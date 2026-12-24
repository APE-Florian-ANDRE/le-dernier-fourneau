"""Assemblage, atlas UV, cuisson Cycles et export GLB."""
import os
import sys
import time
import numpy as np
import bmesh
import bpy
from . import nodes
from .sdf import tris

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
OUT = os.environ.get('FOURNEAU_OUT') or os.path.join(ROOT, 'public', 'models')   # FOURNEAU_OUT : essais hors du jeu
TMP = os.environ.get('FOURNEAU_TMP') or os.path.join('/tmp', 'fourneau_bake')
FAST = '--fast' in sys.argv


def log(*a):
    print('[fourneau]', *a, flush=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nodes.MODES.clear()
    bpy.context.scene.render.fps = 30
    gpu()


def gpu():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'


def inside_out(ob):
    """Pièce fermée dont les faces regardent dedans (lame fine et creusée, révolution prise à rebours) : l'occlusion cuite y serait noire. La remet à l'endroit."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bad = len(bm.faces) > 0 and all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0
    if bad:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
    bm.free()
    return bad


class Kit:
    """Accumule les pièces d'un modèle : maillage, matière, liaison au squelette, densité de texture."""
    def __init__(self, name, size=1024, skel=None, maxtri=None):
        self.name, self.size, self.skel, self.obs, self.maxtri = name, size, skel, [], maxtri

    def fit(self):
        """Ramène le total sous maxtri en allégeant les grosses pièces."""
        from .sdf import decimate
        total = sum(tris(o) for o in self.obs)
        if not self.maxtri or total <= self.maxtri:
            return
        big = [o for o in self.obs if tris(o) > 260 and not o.get('keep')]
        b = sum(tris(o) for o in big)
        r = max(.3, 1 - (total - self.maxtri) / b)
        for o in big:
            decimate(o, int(tris(o) * r))

    def add(self, ob, mat, bind=None, den=1.0, sharp=40, tri=None, keep=False, **w):
        from .sdf import decimate
        if isinstance(ob, (list, tuple)):
            return [self.add(o, mat, bind, den, sharp, tri, keep, **w) for o in ob]
        ob['keep'] = keep
        if tri:
            decimate(ob, tri)
        me = ob.data
        if inside_out(ob):
            log(self.name, ob.name, 'était retournée : faces remises vers dehors')
        me.materials.clear()
        me.materials.append(mat)
        me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
        if not me.uv_layers.get('duv'):
            from .geo import boxuv
            boxuv(ob)
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        me.set_sharp_from_angle(angle=np.radians(sharp))
        a = me.attributes.new('den', 'FLOAT', 'FACE')
        a.data.foreach_set('value', np.full(len(me.polygons), den, np.float32))
        if self.skel is not None:
            self.skel.bind(ob, bind or 'hips', **w)
        self.obs.append(ob)
        return ob

    def join(self):
        for l in {l.name for o in self.obs for l in o.data.uv_layers}:
            pass
        for o in self.obs:
            for l in [l.name for l in o.data.uv_layers if l.name != 'duv']:
                o.data.uv_layers.remove(o.data.uv_layers[l])
        from .geo import join
        ob = join(self.obs, self.name)
        ob.data.name = self.name
        return ob


def atlas(ob, size):
    me = ob.data
    me.uv_layers.new(name='UVMap')
    me.uv_layers.active = me.uv_layers['UVMap']
    me.uv_layers['UVMap'].active_render = True
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=0.0, area_weight=0.3, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    from .geo import loops
    li, ls, lt = loops(ob)
    den = np.empty(len(me.polygons), np.float32)
    me.attributes['den'].data.foreach_get('value', den)
    uv = np.empty(len(li) * 2, np.float32)
    me.uv_layers['UVMap'].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) * np.repeat(den, lt)[:, None]
    me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=3.0 / size, shape_method='CONCAVE' if len(me.polygons) < 26000 else 'AABB')
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(ob, name, size):
    os.makedirs(TMP, exist_ok=True)
    sc = bpy.context.scene
    sc.cycles.use_denoising = False
    sc.render.bake.margin = max(4, size // 128)
    sc.render.bake.margin_type = 'EXTEND'
    mats = [m for m in ob.data.materials]
    emits = any(m.get('emits') for m in mats)
    res = {}
    for mode in ('color', 'orm', 'normal') + (('emit',) if emits else ()):
        s = size // 2 if mode == 'emit' else size
        img = bpy.data.images.new(f'{name}_{mode}', s, s, alpha=False, float_buffer=False)
        img.colorspace_settings.name = 'sRGB' if mode in ('color', 'emit') else 'Non-Color'
        for m in mats:
            nt = m.node_tree
            n = nt.nodes.get('CIBLE') or nt.nodes.new('ShaderNodeTexImage')
            n.name = 'CIBLE'
            n.image = img
            for k in nt.nodes:
                k.select = False
            n.select = True
            nt.nodes.active = n
        nodes.set_mode(mats, mode)
        sc.cycles.samples = 4 if FAST else {'color': 16, 'orm': 24, 'normal': 16, 'emit': 8}[mode]
        t = time.time()
        bpy.ops.object.bake(type='NORMAL' if mode == 'normal' else 'EMIT', use_clear=True)
        f = os.path.join(TMP, f'{name}_{mode}.png')
        img.filepath_raw = f
        img.file_format = 'PNG'
        img.save()
        res[mode] = f
        log(name, mode, s, f'{time.time() - t:.1f}s')
    return res


def final_material(name, files):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    pb = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def tex(mode, nc):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(files[mode], check_existing=False)
        n.image.name = f'{name}_{mode}_f'
        n.image.colorspace_settings.name = 'Non-Color' if nc else 'sRGB'
        return n
    nt.links.new(tex('color', False).outputs[0], pb.inputs['Base Color'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex('orm', True).outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs[1], pb.inputs['Roughness'])
    nt.links.new(sep.outputs[2], pb.inputs['Metallic'])
    grp = bpy.data.node_groups.get('glTF Material Output')
    if not grp:
        grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = nt.nodes.new('ShaderNodeGroup')
    g.node_tree = grp
    nt.links.new(sep.outputs[0], g.inputs['Occlusion'])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.uv_map = 'UVMap'
    nt.links.new(tex('normal', True).outputs[0], nm.inputs['Color'])
    nt.links.new(nm.outputs[0], pb.inputs['Normal'])
    if 'emit' in files:
        nt.links.new(tex('emit', False).outputs[0], pb.inputs['Emission Color'])
        pb.inputs['Emission Strength'].default_value = 1.0
    return m


def finish(kit, clips=None, quality=82):
    """Fusionne, cuit et exporte. clips : fonction(arm) qui crée les actions sur pistes NLA."""
    kit.fit()
    cnt = {}
    for o in kit.obs:
        n = o.name.split('.')[0]
        cnt[n] = cnt.get(n, 0) + tris(o)
    log('détail', ' '.join(f'{a}={b}' for a, b in sorted(cnt.items(), key=lambda q: -q[1])[:18]))
    ob = kit.join()
    log(kit.name, 'triangles', tris(ob), 'matières', len(ob.data.materials))
    atlas(ob, kit.size)
    size = kit.size // 4 if FAST else kit.size
    files = bake(ob, kit.name, size)
    me = ob.data
    fm = final_material(kit.name, files)
    me.materials.clear()
    me.materials.append(fm)
    me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
    me.uv_layers.remove(me.uv_layers['duv'])
    for a in [a.name for a in me.attributes if a.name in ('den', 'fil', 'lips', 'blush', 'brow', 'beard', 'socket')]:
        me.attributes.remove(me.attributes[a])
    sel = [ob]
    if kit.skel is not None:
        arm = kit.skel.armature(kit.name)
        ob.parent = arm
        md = ob.modifiers.new('Armature', 'ARMATURE')
        md.object = arm
        sel.append(arm)
        if clips:
            clips(arm)
    export(kit.name, sel, quality)
    return ob


def export(name, sel, quality):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in sel:
        o.select_set(True)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
        export_image_format='WEBP', export_image_quality=quality, export_tangents=False, export_attributes=False,
        export_vertex_color='NONE', export_animations=len(sel) > 1, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
        export_frame_step=1, export_optimize_animation_size=True, export_skins=True, export_influence_nb=4,
        export_morph=False, export_cameras=False, export_lights=False, export_extras=False)
    log(name, 'exporté', f'{os.path.getsize(path) / 1e6:.2f} Mo')
