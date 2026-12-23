"""Icône de l'application : la bouche d'un four de pierre où couve le feu. blender -b --python icone.py -- sortie.png"""
import bpy, math, random, sys
random.seed(7)
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, col, rough=.85, metal=0, bump=.4, scale=6, glow=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = next((x for x in n if x.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        n.clear(); b = n.new('ShaderNodeBsdfPrincipled'); l.new(b.outputs[0], n.new('ShaderNodeOutputMaterial').inputs['Surface'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 10
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
    r.color_ramp.elements[0].color = (*[c * .45 for c in col], 1); r.color_ramp.elements[1].color = (*col, 1)
    c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], t.inputs['Vector'])
    l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
    k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = .06
    l.new(t.outputs['Fac'], k.inputs['Height']); l.new(k.outputs['Normal'], b.inputs['Normal'])
    if glow:
        e = n.new('ShaderNodeValToRGB'); e.color_ramp.elements[0].position = .42; e.color_ramp.elements[1].position = .66
        e.color_ramp.elements[0].color = (.12, .004, 0, 1); e.color_ramp.elements[1].color = (1, .17, .012, 1)
        l.new(t.outputs['Fac'], e.inputs['Fac']); l.new(e.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    return m

def block(loc, size, rot, m, bevel=.05, taper=1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False)
    for v in o.data.vertices:  # claveau : plus étroit vers le centre de l'arche
        if v.co.x < 0: v.co.z *= taper
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4
    s = o.modifiers.new('s', 'SUBSURF'); s.subdivision_type = 'SIMPLE'; s.levels = s.render_levels = 3
    t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = .45
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .05; d.texture_coords = 'GLOBAL'
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

stone = [mat(f'p{i}', c, scale=5 + i) for i, c in enumerate([(.17, .15, .14), (.21, .19, .175), (.13, .12, .115)])]
iron = mat('fer', (.09, .085, .085), .45, .9, .25, 9)
coal = mat('braise', (.03, .025, .02), .9, 0, 1, 3.2, 2.4)
# Plaque arrondie du fond, comme une taque de fonte
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, .75, 0)); p = bpy.context.object
p.scale = (4.0, .5, 4.0); bpy.ops.object.transform_apply(scale=True)
b = p.modifiers.new('b', 'BEVEL'); b.width = .8; b.segments = 24; b.affect = 'EDGES'; b.limit_method = 'WEIGHT'
w = p.data.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
for e in p.data.edges:
    a, c = (p.data.vertices[i].co for i in e.vertices)
    w.data[e.index].value = 1.0 if abs(a.y - c.y) > .1 else 0
b2 = p.modifiers.new('b2', 'BEVEL'); b2.width = .07; b2.segments = 4; b2.limit_method = 'ANGLE'
p.data.materials.append(iron); bpy.ops.object.shade_smooth()
# Arche : deux jambages et neuf claveaux
for s in (-1, 1):
    for j in range(3):
        block((s * 1.13, .25, -1.32 + j * .5), (.56 + random.uniform(-.03, .03), .75, .47), (0, random.uniform(-.03, .03), 0), random.choice(stone))
for i in range(9):
    a = math.pi * (i + .5) / 9
    big = 1.18 if i == 4 else 1
    block((1.13 * math.cos(a), .25 - (.05 if i == 4 else 0), .02 + 1.13 * math.sin(a)), (.58 * big, .75, .47), (0, -a, 0), stone[i % 3], taper=.76)
block((0, .15, -1.62), (3.1, 1.0, .22), (0, 0, 0), stone[2])
# Fond noir, braises, grille
back = mat('suie', (.012, .01, .009), 1)
block((0, .62, -.3), (1.75, .1, 2.6), (0, 0, 0), back, .01)
for _ in range(110):
    x = random.uniform(-.8, .8); h = -1.42 + random.random() ** 1.5 * .75 * (1 - (x / .95) ** 2)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=random.uniform(.09, .19), location=(x, random.uniform(.05, .5), h), rotation=[random.random() * 6 for _ in range(3)])
    o = bpy.context.object; o.scale = [random.uniform(.7, 1.2) for _ in range(3)]
    t = bpy.data.textures.get('c') or bpy.data.textures.new('c', 'VORONOI'); t.noise_scale = .16
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .07; d.texture_coords = 'GLOBAL'
    o.data.materials.append(coal)
# Un marteau posé debout devant le feu
bois = mat('bois', (.16, .075, .035), .6, 0, .3, 14)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.085, depth=1.75, location=(0, -.32, -.62)); h = bpy.context.object
h.data.materials.append(bois); bpy.ops.object.shade_smooth()
acier = mat('acier', (.42, .4, .38), .32, 1, .15, 12)
block((0, -.32, .3), (1.06, .42, .42), (0, 0, 0), acier, .07)
block((0, -.32, .3), (.34, .5, .5), (0, 0, 0), iron, .04)

def light(kind, loc, energy, col, size=1, to=(0, 0, 0)):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = col
    if kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new('l', d); o.location = loc; bpy.context.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light('POINT', (0, .2, -.75), 110, (1, .33, .07), .25)
light('POINT', (0, -.05, -.1), 60, (1, .42, .12), .3)
light('AREA', (-3.2, -4, 4), 700, (.72, .82, 1), 2.2)
light('AREA', (3.5, -3, .5), 380, (1, .62, .35), 2)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
wn = sc.world.node_tree; wn.nodes.clear(); bg = wn.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.02, .024, .03, 1)
wn.links.new(bg.outputs[0], wn.nodes.new('ShaderNodeOutputWorld').inputs['Surface'])
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 4.45
co = bpy.data.objects.new('c', cam); co.location = (0, -10, 0); co.rotation_euler = (math.pi / 2, 0, 0)
bpy.context.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 1024
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out
bpy.ops.render.render(write_still=True)
