"""Réimporte un GLB, contrôle clips, os, dimensions, poids, et compose une planche d'aperçus.
blender -b --python verify.py -- f_piocheur [--views front,quarter,back,side] [--frames Attack_A:0.0,0.3,0.5;Walk:0,.5] [--res 420x560] [--dist k] [--fps]"""
import math
import os
import sys
import numpy as np
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import bake

av = sys.argv[sys.argv.index('--') + 1:]
name = av[0]
opt = lambda k, d=None: av[av.index(k) + 1] if k in av else d
W, Hh = map(int, opt('--res', '420x600').split('x'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bake.gpu()
sc = bpy.context.scene
sc.render.fps = 30
path = os.path.join(bake.OUT, name + '.glb')
bpy.ops.import_scene.gltf(filepath=path)
obs = [o for o in sc.objects if o.type == 'MESH' and not o.name.startswith('Icosph')]
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
for o in obs:
    me = o.data
    me.calc_loop_triangles()
    print('[verif]', name, 'maillage', o.name, 'tris', len(me.loop_triangles), 'mats', len(me.materials), 'uv', [u.name for u in me.uv_layers])
    if arm:
        w = [sum(g.weight for g in v.groups) for v in me.vertices]
        nb = [sum(1 for g in v.groups if g.weight > 0) for v in me.vertices]
        print('[verif] poids min/max', round(min(w), 3), round(max(w), 3), 'influences max', max(nb))
print('[verif] fichier %.2f Mo' % (os.path.getsize(path) / 1e6), 'images', [(i.name, tuple(i.size)) for i in bpy.data.images if i.size[0]])
acts = {}
if arm:
    print('[verif] os', [b.name for b in arm.data.bones])
    if arm.animation_data:
        for tr in arm.animation_data.nla_tracks:
            acts[tr.name] = tr.strips[0]
        if arm.animation_data.action:
            a = arm.animation_data.action
            acts.setdefault(a.name, None)
    print('[verif] clips', {k: round((s.frame_end - s.frame_start) / 30, 2) for k, s in acts.items() if s})


def pose(clip, k):
    ad = arm.animation_data
    ad.action = None
    for tr in ad.nla_tracks:
        tr.mute = tr.name != clip
        tr.is_solo = False
    s = acts[clip]
    f = s.frame_start + (s.frame_end - s.frame_start) * k
    sc.frame_set(int(f), subframe=f - int(f))


def bounds():
    dg = bpy.context.evaluated_depsgraph_get()
    P = []
    for o in obs:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        c = np.empty(len(m.vertices) * 3, np.float32)
        m.vertices.foreach_get('co', c)
        M = np.array(e.matrix_world)
        P.append(c.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        e.to_mesh_clear()
    P = np.concatenate(P)
    return P.min(0), P.max(0)


if arm:
    if acts and 'Idle' in acts:
        pose('Idle', 0)
    if name != 'fps_arms':
        # Point le plus bas de chaque clip : trahit un pied flottant ou un membre sous le sol.
        for cl in acts:
            z = []
            for q in np.linspace(0, 1, 13):
                pose(cl, q)
                z.append(round(float(bounds()[0][2]) * 100, 1))
            print('[verif] sol (cm)', cl, z)
        if 'Idle' in acts:
            pose('Idle', 0)
lo, hi = bounds()
print('[verif] dimensions (x, y, z Blender ; z = haut)', np.round(hi - lo, 3), 'min', np.round(lo, 3), 'max', np.round(hi, 3))

wd = bpy.data.worlds.new('w')
sc.world = wd
wd.use_nodes = True
wd.node_tree.nodes.clear()
bg = wd.node_tree.nodes.new('ShaderNodeBackground')
wd.node_tree.links.new(bg.outputs[0], wd.node_tree.nodes.new('ShaderNodeOutputWorld').inputs[0])
# Environnement contrasté : ciel clair, horizon chaud, sol sombre ; fond uni pour la caméra.
g = sys.modules['lib.nodes'].G('ciel')
nt = wd.node_tree
tc = nt.nodes.new('ShaderNodeTexCoord')
sp = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Generated'], sp.inputs[0])
rp = nt.nodes.new('ShaderNodeValToRGB')
el = rp.color_ramp.elements
el[0].position, el[0].color = 0.0, (.035, .03, .028, 1)
el[1].position, el[1].color = 1.0, (.30, .38, .50, 1)
for ps, c in ((.44, (.05, .045, .04, 1)), (.50, (.42, .38, .35, 1)), (.58, (.22, .25, .30, 1)), (.72, (.80, .88, 1.0, 1)), (.82, (.35, .42, .52, 1))):
    el.new(ps).color = c
mr = nt.nodes.new('ShaderNodeMapRange')
mr.inputs['From Min'].default_value = -1
nt.links.new(sp.outputs[2], mr.inputs[0])
nt.links.new(mr.outputs[0], rp.inputs[0])
lp = nt.nodes.new('ShaderNodeLightPath')
mx = nt.nodes.new('ShaderNodeMix')
mx.data_type = 'RGBA'
nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0])
nt.links.new(rp.outputs[0], mx.inputs[6])
mx.inputs[7].default_value = (.13, .14, .15, 1)
nt.links.new(mx.outputs[2], bg.inputs[0])


def lamp(e, rot, col, size=.12):
    l = bpy.data.lights.new('s', 'SUN')
    l.energy, l.color, l.angle = e, col, size
    o = bpy.data.objects.new('s', l)
    o.rotation_euler = [math.radians(v) for v in rot]
    sc.collection.objects.link(o)


lamp(4.2, (52, 0, -38), (1, .93, .84))
lamp(2.2, (65, 0, 150), (.62, .76, 1))
lamp(1.0, (75, 0, 60), (1, .7, .5))
if '--fps' not in av and not name.startswith('w_'):
    me = bpy.data.meshes.new('sol')
    me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('sol', me)
    m = bpy.data.materials.new('sol')
    m.use_nodes = True
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.07, .07, .075, 1)
    me.materials.append(m)
    sc.collection.objects.link(o)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y = W, Hh
sc.cycles.samples = int(opt('--spp', '20'))
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 3
sc.view_settings.view_transform = 'AgX'
sc.view_settings.exposure = float(opt('--ev', '0.25'))
YAW = {'front': 0, 'quarter': 38, 'side': 90, 'back': 180, 'left': -90, 'quarter2': -40, 'backq': 145}
tiles = []


def shoot(yaw, lo, hi, pitch=8, k=float(opt('--dist', '1')), focus=None):
    c = (lo + hi) / 2 if focus is None else np.array(focus[:3])
    r = max((hi - lo)[2] * .5, (np.linalg.norm((hi - lo)[:2]) * .5) * Hh / W) if focus is None else focus[3]
    cam.data.type = 'PERSP'
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.angle = math.radians(26)
    d = r / math.tan(math.radians(13)) * 1.12 * k + (hi - lo)[1] * .3 * (focus is None)
    a, b = math.radians(yaw), math.radians(pitch)
    v = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
    cam.location = Vector(c.tolist()) + v * d
    cam.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
    snap()


def snap():
    f = os.path.join(bake.TMP, 'tile.png')
    sc.render.filepath = f
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(f, check_existing=False)
    a = np.empty(W * Hh * 4, np.float32)
    i.pixels.foreach_get(a)
    tiles.append(a.reshape(Hh, W, 4)[::-1])
    bpy.data.images.remove(i)


os.makedirs(bake.TMP, exist_ok=True)
fps = '--fps' in av
held = []
# --tenir w_lance : l'arme dans la main droite, vue de l'extérieur, accessoires de champion masqués.
if opt('--tenir', ''):
    old = set(sc.objects)
    for o in old:
        o.hide_render = o.hide_render or o.name.startswith('acc_')
    bpy.ops.import_scene.gltf(filepath=os.path.join(bake.OUT, opt('--tenir') + '.glb'))
    held = [(o, 'weapon_r', o.matrix_world.copy()) for o in set(sc.objects) - old if o.parent is None]
if fps:
    # Repère du jeu : œil à l'origine, regard -Z three = +Y Blender.
    cam.location = (0, 0, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.angle = math.radians(75)
    cam.data.clip_start = .05
    for b, m in (('weapon_r', opt('--r', 'w_epee')), ('shield_l', opt('--l', 'w_bouclier'))):
        if m == 'none' or not os.path.exists(os.path.join(bake.OUT, m + '.glb')):
            continue
        old = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(bake.OUT, m + '.glb'))
        for o in set(sc.objects) - old:
            if o.parent is None:
                held.append((o, b, o.matrix_world.copy()))
focus = [float(v) for v in opt('--focus').split(',')] if opt('--focus') else None
for v in [v for v in opt('--views', '' if fps else 'front,quarter,back').split(',') if v]:
    shoot(YAW[v], lo, hi, focus=focus)
from mathutils import Matrix
fr = opt('--frames')
if fr:
    for part in fr.split(';'):
        clip, ks = part.split(':')
        yaw = opt('--yaw', '38')
        for k in ks.split(','):
            pose(clip, float(k))
            if held:
                bpy.context.view_layer.update()
                for o, b, m0 in held:
                    pb = arm.pose.bones[b]
                    # Un enfant glTF d'os : repère Y haut du modèle = repère de l'os.
                    o.matrix_world = arm.matrix_world @ pb.matrix @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))) @ m0
            if fps:
                snap()
            else:
                shoot(float(yaw), lo, hi, k=float(opt('--fdist', '1.25')), focus=focus)
cols = int(opt('--cols', str(min(len(tiles), 4))))
rows = math.ceil(len(tiles) / cols)
sheet = np.ones((rows * Hh, cols * W, 4), np.float32) * .1
for i, t in enumerate(tiles):
    y, x = divmod(i, cols)
    sheet[y * Hh:(y + 1) * Hh, x * W:(x + 1) * W] = t
img = bpy.data.images.new('planche', cols * W, rows * Hh)
sheet[..., 3] = 1
img.pixels.foreach_set(sheet[::-1].astype(np.float32).ravel())
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'previews', name + opt('--suffix', '') + '.png')
img.filepath_raw = out
img.file_format = 'PNG'
img.save()
print('[verif] planche', out)
