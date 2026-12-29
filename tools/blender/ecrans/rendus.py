"""Images des écrans de chargement et de l'arène, rendues depuis les GLB du jeu (lecture seule) vers public/images/ecrans/*.webp.
blender -b --python rendus.py -- [nuit] [village] [arene] [brenna] [oric] [sifa] [ilse] [rodeur] [piocheur] [arbaletrier] [fouisseur] [enclume] [sonneur] [bouclier] [lanterne] [fondeuse] [--fast] [--out=DOSSIER]"""
import math
import os
import random
import sys
import bpy
from mathutils import Euler, Matrix, Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from lib import bake

av = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
fast = '--fast' in av
OUT = next((a[6:] for a in av if a.startswith('--out=')), os.path.join(bake.ROOT, 'public', 'images', 'ecrans'))
want = [a for a in av if not a.startswith('--')] or ['nuit', 'village', 'arene', 'brenna', 'oric', 'sifa', 'ilse']
rnd = random.Random(7)


def scene(sky, power, clear=False, fog=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bake.gpu()
    sc = bpy.context.scene
    sc.cycles.samples = 40 if fast else 260
    sc.cycles.use_denoising = True
    sc.render.film_transparent = clear
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    im = sc.render.image_settings
    im.file_format, im.color_mode, im.quality = 'WEBP', 'RGBA' if clear else 'RGB', 84
    w = bpy.data.worlds.new('ciel')
    sc.world, w.use_nodes = w, True
    nt = w.node_tree
    bg = nt.nodes['Background'] if 'Background' in nt.nodes else nt.nodes.new('ShaderNodeBackground')
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_WORLD'), None) or nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*sky, 1), power
    if fog:                      # brume contenue dans une boîte : le ciel reste net
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 6, 4.9))
        box = bpy.context.object
        box.scale = (60, 40, 10)
        m = bpy.data.materials.new('brume')
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        v = t.nodes.new('ShaderNodeVolumePrincipled')
        v.inputs['Density'].default_value, v.inputs['Anisotropy'].default_value = fog, .45
        t.links.new(v.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs['Volume'])
        box.data.materials.append(m)
        sc.cycles.volume_step_rate = 4
    return sc


def look(o, to):
    o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()


def lamp(at, to, watt, col, size=1.0, kind='AREA'):
    l = bpy.data.lights.new('lampe', kind)
    l.energy, l.color = watt, col
    if kind == 'AREA':
        l.size = size
    else:
        l.shadow_soft_size = size
    o = bpy.data.objects.new('lampe', l)
    bpy.context.collection.objects.link(o)
    o.location = at
    look(o, to)
    return o


def camera(sc, at, to, lens, res, focus=None, stop=2.8):
    c = bpy.data.cameras.new('vue')
    c.lens = lens
    o = bpy.data.objects.new('vue', c)
    bpy.context.collection.objects.link(o)
    o.location = at
    look(o, to)
    if focus is not None:
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, focus, stop
    sc.camera = o
    sc.render.resolution_x, sc.render.resolution_y = res


def bounds(obs):
    bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in obs if o.type == 'MESH' for c in o.bound_box]
    return [Vector([f(p[a] for p in P) for a in range(3)]) for f in (min, max)]


def load(name, at=(0, 0, 0), rot=(0, 0, 0), clip=None, k=.3, sit=None):
    """Pose un modèle ; `clip`, `k` : geste et instant (0 à 1) ; `sit` : hauteur où repose son point le plus bas."""
    olds, acts = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(bake.OUT, name + '.glb'))
    new = [o for o in bpy.data.objects if o not in olds]
    for o in [o for o in new if o.name.startswith('Icosph')]:
        new.remove(o)
        bpy.data.objects.remove(o)
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    if arm and clip:
        act = next(a for a in bpy.data.actions if a not in acts and a.name.split('.')[0].split('_' + arm.name)[0] == clip or a not in acts and a.name.startswith(clip))
        ad = arm.animation_data or arm.animation_data_create()
        for t in ad.nla_tracks:
            t.mute = True
        ad.action = act
        if getattr(act, 'slots', None):
            ad.action_slot = act.slots[0]
        # Chaque figure garde sa pose : on la fige avant d'en charger une autre.
        a, b = act.frame_range
        bpy.context.scene.frame_set(int(a + (b - a) * k))
        pose = {p.name: p.matrix_basis.copy() for p in arm.pose.bones}
        ad.action = None
        for t in list(ad.nla_tracks):
            ad.nla_tracks.remove(t)
        for p in arm.pose.bones:
            p.matrix_basis = pose[p.name]
    top = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(top)
    for o in new:
        if o.parent is None:
            o.parent = top
    top.location, top.rotation_euler = at, Euler(rot)
    if sit is not None:
        top.location.z += sit - bounds(new)[0].z
    return new


def shader(t):
    t.nodes.clear()
    p = t.nodes.new('ShaderNodeBsdfPrincipled')
    t.links.new(p.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    return p


def stuff(name, base, dark, scale, rough=.9, bump=.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = shader(t)
    n, r = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeValToRGB')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, 12, .62
    co = t.nodes.new('ShaderNodeTexCoord')
    t.links.new(co.outputs['Object'], n.inputs['Vector'])
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = .32, (*dark, 1)
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = .68, (*base, 1)
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = bump, .03
    t.links.new(n.outputs['Fac'], r.inputs['Fac'])
    t.links.new(r.outputs[0], p.inputs['Base Color'])
    t.links.new(n.outputs['Fac'], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    p.inputs['Roughness'].default_value = rough
    return m


def glow(col, power):
    m = bpy.data.materials.new('braise')
    m.use_nodes = True
    p = shader(m.node_tree)
    p.inputs['Base Color'].default_value = (*col, 1)
    p.inputs['Emission Color'].default_value, p.inputs['Emission Strength'].default_value = (*col, 1), power
    return m


def ground(mat, size=60, h=.12, cells=220, scale=1.6):
    bpy.ops.mesh.primitive_grid_add(size=size, x_subdivisions=cells, y_subdivisions=cells)
    g = bpy.context.object
    tex = bpy.data.textures.new('relief', 'CLOUDS')
    tex.noise_scale, tex.noise_depth = scale, 4
    d = g.modifiers.new('relief', 'DISPLACE')
    d.texture, d.strength, d.mid_level, d.texture_coords = tex, h, .5, 'GLOBAL'
    for f in g.data.polygons:
        f.use_smooth = True
    g.data.materials.append(mat)
    return g


def block(at, dim, mat, rot=0.0, wear=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, rot))
    o = bpy.context.object
    o.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('usure', 'BEVEL')
    b.width, b.segments = wear, 3
    o.data.materials.append(mat)
    return o


def wall(x0, x1, y, h, mat, thick=.9, course=.52):
    """Appareil de blocs irréguliers."""
    for r in range(int(h / course)):
        x = x0 - rnd.random() * .7
        while x < x1:
            w = .7 + rnd.random() * .8
            block((x + w / 2, y + rnd.uniform(-.05, .05), course * (r + .5)), (w - .025, thick, course - .025), mat, rnd.uniform(-.01, .01))
            x += w


def embers(n, lo, hi, size, power, col=(1, .28, .05)):
    m = glow(col, power)
    for _ in range(n):
        s = size * rnd.uniform(.5, 1.5)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=s, location=[rnd.uniform(a, b) for a, b in zip(lo, hi)])
        o = bpy.context.object
        o.scale = (1, 1, rnd.uniform(1, 3.2))
        o.rotation_euler = (rnd.uniform(-.7, .7), rnd.uniform(-.7, .7), 0)
        o.data.materials.append(m)


def flame(at, h=.7):
    """Lit de braises et langues de feu."""
    hot = glow((1, .20, .025), 16)
    for _ in range(26):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rnd.uniform(.03, .06), location=(at[0] + rnd.gauss(0, .09), at[1] + rnd.gauss(0, .09), at[2] + rnd.uniform(-.02, .05)))
        bpy.context.object.data.materials.append(hot)
    lamp((at[0], at[1], at[2] + .32), at, 210 * h, (1, .36, .10), .16, 'POINT')


def shoot(sc, name):
    os.makedirs(OUT, exist_ok=True)
    if fast:
        sc.render.resolution_percentage = 50
    sc.render.filepath = os.path.join(OUT, name + '.webp')
    bpy.ops.render.render(write_still=True)
    print('[ecrans]', name, '%d Ko' % (os.path.getsize(sc.render.filepath) / 1024), flush=True)


STONE = dict(base=(.17, .155, .14), dark=(.045, .042, .04), scale=3.2)
WIDE = (1600, 900)


def nuit():
    """Les Sourds passent la porte, feu dans le dos."""
    sc = scene((.035, .05, .085), .55, fog=.022)
    ground(stuff('neige', (.62, .68, .78), (.30, .33, .40), 2.2, .7, .35), h=.22)
    st = stuff('pierre', **STONE)
    wall(-13, -2.9, 6, 7, st, 1.4)
    wall(3.6, 14, 6, 7, st, 1.4)
    for i in range(9):           # linteau en arc
        a = math.pi * (i + .5) / 9
        block((.35 - 3.5 * math.cos(a), 6, 4.1 + 1.7 * math.sin(a)), (1.35, 1.6, 1.0), st, 0).rotation_euler = (0, a - math.pi / 2, 0)
    cast = [('f_piocheur', 1.1, .4, .12, 'Walk', .22), ('f_rodeur', 3.0, 1.3, -.25, 'Run', .3), ('f_arbaletrier', -.9, 3.0, .15, 'Walk', .6),
            ('f_enclume', 4.6, 3.4, -.2, 'Walk', .35), ('f_rodeur', -.1, 5.2, .1, 'Walk', .75), ('f_piocheur', 2.0, 5.4, -.05, 'Walk', .5), ('f_sonneur', .9, 9.6, 0, 'Walk', .3)]
    for n, x, y, r, c, k in cast:
        load(n, (x, y, .02), (0, 0, r), c, k)
    lamp((.5, 15, 3.4), (1, 0, 1), 3900, (1, .34, .09), 5)
    lamp((-9, -3, 9), (1, 2, 1), 900, (.42, .58, 1), 5)
    lamp((8, -4, 4), (2, 1, 1), 240, (.55, .68, 1), 3)
    embers(90, (-3, -2, .3), (7, 9, 5), .009, 26)
    camera(sc, (-1.7, -6.4, 1.25), (.55, 2, 1.72), 34, WIDE, 7.4, 3.2)
    shoot(sc, 'nuit')


def village():
    """L'établi de Maud au petit jour."""
    sc = scene((.20, .30, .50), .30, fog=.02)
    ground(stuff('terre', (.40, .38, .37), (.09, .075, .065), 3.4, .85, .7), h=.06)
    st = stuff('pierre', **STONE)
    wall(-9, 10, 3.6, 5.2, st, .9)
    wood = stuff('poutre', (.16, .10, .06), (.05, .03, .02), 9, .8, .6)
    for x in (-3.1, 1.15, 5.2):
        block((x, 2.95, 2.4), (.30, .30, 4.8), wood)
    block((0, 2.95, 3.0), (18, .28, .32), wood)
    load('p_enclume', (.62, 0, 0), (0, 0, .35))
    load('w_marteau', (.98, -.16, 1.2), (math.radians(86), 0, math.radians(64)), sit=.845)
    load('p_brasero', (1.95, 1.0, 0))
    load('p_soufflet', (3.0, 1.9, 0), (0, 0, -.9))
    load('p_tonneau', (-.95, 1.9, 0), (0, 0, .4))
    load('p_tonneau', (-1.75, 2.3, 0), (0, 0, 1.7))
    load('w_bouclier', (-.42, 2.72, 1.9), (0, .12, 0))
    load('w_epee', (.30, 2.76, 1.35), (0, -.25, 0))
    flame((1.95, 1.0, .90), 1.0)
    lamp((-6, -3, 4.5), (0, 1, .7), 420, (.50, .68, 1), 1.6)
    lamp((1.5, .2, 1.6), (.5, 0, .8), 26, (1, .46, .16), .5)
    embers(46, (1.2, .3, 1.0), (2.8, 1.7, 2.7), .0045, 30)
    camera(sc, (-1.05, -2.75, 1.42), (.62, .75, .99), 36, WIDE, 3.2, 2.8)
    shoot(sc, 'village')


def arene():
    """Le fond du puits, avant l'entrée des duellistes."""
    sc = scene((.04, .05, .08), .12, fog=.018)
    ground(stuff('scorie', (.10, .085, .075), (.018, .016, .015), 5, .7, .8), h=.05)
    st = stuff('pierre', **STONE)
    for tier, (r, z, h) in enumerate(((7.2, .55, 1.1), (8.4, 1.1, 2.2), (9.7, 1.75, 3.5), (11.2, 3.4, 6.8), (12, 6.5, 13))):
        n = 34 + tier * 5
        for i in range(n):
            a = 2 * math.pi * i / n
            block((r * math.sin(a), 1.5 + r * math.cos(a), z + rnd.uniform(-.02, .02)), (2 * math.pi * r / n - .06, 1.25, h), st, -a, .06)
    load('w_epee', (-.72, .15, .86), (math.pi + .10, .16, .3), sit=-.10)
    load('w_marteau', (1.15, .25, 1), (math.pi - .05, -.12, .5), sit=-.03)
    load('w_bouclier', (-1.25, .55, .1), (math.radians(-86), .05, .7), sit=-.09)
    load('w_arc', (1.75, .75, .1), (math.radians(88), .1, .9), sit=.0)
    for x in (-2.7, 3.3):
        load('p_brasero', (x, 3.0, 0))
        flame((x, 3.0, .90), 2.6)
    lamp((.4, 4.5, 10), (.3, .3, 0), 900, (.62, .74, 1), .8)
    lamp((-3, -3, 1.6), (.3, .5, .4), 34, (1, .58, .32), 1.2)
    embers(70, (-3, 0, .1), (4, 5, 3.2), .005, 30)
    camera(sc, (-.15, -3.0, .82), (.28, 1.4, .92), 32, WIDE, 3.3, 2.8)
    shoot(sc, 'arene')


def dress(obs, name, look):
    """Pose une parure d'arène sur une arme : les mêmes images que dans le jeu."""
    if not os.path.exists(os.path.join(bake.OUT, 'parures', f'{name}_{look}_color.webp')):
        return
    for m in {m for o in obs if o.type == 'MESH' for m in o.data.materials}:
        nt = m.node_tree
        for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE']:
            mode = next((k for k in ('color', 'orm') if n.image.name.split('.')[0].endswith('_' + k)), None)
            if mode:
                n.image = bpy.data.images.load(os.path.join(bake.OUT, 'parures', f'{name}_{look}_{mode}.webp'))
                n.image.colorspace_settings.name = 'sRGB' if mode == 'color' else 'Non-Color'
        glow = os.path.join(bake.OUT, 'parures', f'{name}_{look}_emit.webp')
        if os.path.exists(glow):
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = bpy.data.images.load(glow)
            pb = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            nt.links.new(t.outputs[0], pb.inputs['Emission Color'])
            pb.inputs['Emission Strength'].default_value = 2.2


def kit(name, parts, look=None):
    """Les armes d'un héros, cadrées sur leur encombrement ; `look` : dans une parure d'arène."""
    sc = scene((.42, .50, .62), .30, clear=True)
    got = [(p[0], load(*p)) for p in parts]
    for n, obs in got:
        if look:
            dress(obs, n, look)
    lo, hi = bounds([o for _, obs in got for o in obs])
    mid = (lo + hi) / 2
    for at, watt, col, size in (((-1.6, -2.4, 1.5), 160, (1, .82, .62), 1.0), ((1.9, -1.3, .1), 44, (.70, .82, 1), 1.2), ((.4, 1.9, 1.1), 150, (1, .52, .22), .7)):
        lamp(mid + Vector(at), mid, watt, col, size)
    camera(sc, mid + Vector((0, -6, .1)), mid, 60, (560, 700))
    c = sc.camera.data
    c.sensor_fit, c.sensor_height, c.sensor_width = 'VERTICAL', 30, 24
    c.lens = 6 * .93 * min(30 / (hi.z - lo.z), 24 / (hi.x - lo.x))
    shoot(sc, name + (f'_{look}' if look else ''))


def brenna(look=None):
    kit('brenna', [('w_bouclier', (.06, .05, .52), (0, 0, .22)), ('w_epee', (-.33, -.16, .20), (0, math.radians(24), .2))], look)


def oric(look=None):
    kit('oric', [('w_marteau', (0, 0, 0), (0, math.radians(27), .5))], look)


def sifa(look=None):
    kit('sifa', [('w_arc', (.16, 0, .56), (0, math.radians(-14), 1.25)), ('w_dague', (-.20, -.16, .32), (0, math.radians(24), .3)), ('w_fleche', (-.02, -.08, .16), (0, math.radians(24), .2))], look)


def ilse(look=None):
    # La lance fait près de deux mètres : couchée en travers, le grappin pend devant elle.
    kit('ilse', [('w_lance', (-.30, 0, .12), (0, math.radians(38), .35)), ('w_grappin', (.30, -.22, .10), (math.pi, math.radians(12), .5))], look)


def sourd(kind, clip, k, turn=.45, fill=.94):
    """Portrait en pied d'un Sourd pour le carnet, fond transparent."""
    sc = scene((.42, .50, .62), .34, clear=True)
    lo, hi = bounds(load('f_' + kind, (0, 0, 0), (0, 0, turn), clip, k))
    mid, tall = (lo + hi) / 2, hi.z - lo.z
    for at, watt, col, size in (((-1.6, -2.4, 1.3), 230, (1, .84, .66), 1.2), ((2.0, -1.5, .2), 70, (.70, .82, 1), 1.4), ((.6, 2.0, 1.1), 260, (1, .50, .20), .9)):
        lamp(mid + Vector(at) * tall / 1.8, mid, watt * (tall / 1.8) ** 2, col, size)
    camera(sc, mid + Vector((0, -7, .35)), mid, 60, (480, 600))
    c = sc.camera.data
    c.sensor_fit, c.sensor_height, c.sensor_width = 'VERTICAL', 30, 24
    # Les boîtes des modèles animés sont larges : on cadre sur la silhouette, pas sur elles.
    dg = bpy.context.evaluated_depsgraph_get()
    pts = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' for v in o.evaluated_get(dg).data.vertices]
    x0, x1, z0, z1 = min(q.x for q in pts), max(q.x for q in pts), min(q.z for q in pts), max(q.z for q in pts)
    at = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
    sc.camera.location = at + Vector((0, -7, .35))
    look(sc.camera, at)
    c.lens = 7 * fill * min(30 / (z1 - z0), 24 / (x1 - x0))
    shoot(sc, 'sourd_' + kind)


SOURDS = dict(rodeur=('Walk', .3), piocheur=('Attack_A', .3), arbaletrier=('Attack_B', .35), fouisseur=('Run', .2), enclume=('Walk', .3), sonneur=('Walk', .3), bouclier=('Walk', .3), fondeuse=('Idle', .3), lanterne=('Walk', .3, -.65))
for w in want:
    if '_' in w:
        globals()[w.split('_')[0]](w.split('_')[1])
        continue
    sourd(w, *SOURDS[w]) if w in SOURDS else globals()[w]()
