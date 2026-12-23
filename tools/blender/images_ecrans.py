"""Images des écrans : coffre fermé, entrouvert, ouvert (même cadrage, même lumière) et mannequin de face, fond transparent.
Part des GLB du jeu, en lecture seule ; écrit public/images/*.webp.
blender -b --python images_ecrans.py -- [coffre] [mannequin] [--fast]"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import bake

av = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = [a for a in av if not a.startswith('--')] or ['coffre', 'mannequin']
OUT = os.path.join(bake.ROOT, 'public', 'images')
D, HB = .31, .46            # demi-profondeur et haut de la caisse, voir models/p_coffre.py
HINGE = Vector((0, D + .012, HB + .004))
STATES = (('ferme', 0), ('entrouvert', 13), ('ouvert', 74))


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bake.gpu()
    sc = bpy.context.scene
    sc.cycles.samples = 48 if '--fast' in av else 320
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.quality = 88
    w = bpy.data.worlds.new('atelier')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new('ShaderNodeBackground')
    nt.links.new(bg.outputs[0], nt.nodes.new('ShaderNodeOutputWorld').inputs[0])
    bg.inputs[0].default_value = (.42, .50, .62, 1)
    bg.inputs[1].default_value = .30
    return sc


def lamp(at, to, watt, col, size):
    l = bpy.data.lights.new('lampe', 'AREA')
    l.energy, l.color, l.size = watt, col, size
    o = bpy.data.objects.new('lampe', l)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()


def camera(sc, at, to, lens, res):
    c = bpy.data.cameras.new('vue')
    c.lens, c.sensor_width, c.sensor_fit = lens, 36, 'HORIZONTAL'
    o = bpy.data.objects.new('vue', c)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = o
    sc.render.resolution_x, sc.render.resolution_y = res


def load(name):
    bpy.ops.import_scene.gltf(filepath=os.path.join(bake.OUT, name + '.glb'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('Icosph')]
    for o in obs:       # repère du monde dans le maillage
        o.data.transform(o.matrix_world)
        o.parent, o.matrix_world = None, Matrix()
    return obs


def split_lid(ob):
    """Le modèle est d'un seul tenant : on reconnaît le couvercle à ses pièces, toutes au-dessus de la caisse, plus le moraillon."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    # Les coutures UV séparent les sommets du GLB : on relie les faces par position.
    at, faces_of = {}, {}
    for f in bm.faces:
        for v in f.verts:
            k = tuple(round(c * 2e4) for c in v.co)
            faces_of.setdefault(k, []).append(f.index)
            at.setdefault(f.index, []).append(k)
    seen, lid, n = set(), set(), 0
    for f in bm.faces:
        if f.index in seen:
            continue
        part, todo = [], [f.index]
        seen.add(f.index)
        while todo:
            i = todo.pop()
            part.append(i)
            for k in at[i]:
                for j in faces_of[k]:
                    if j not in seen:
                        seen.add(j)
                        todo.append(j)
        P = [v.co for i in part for v in bm.faces[i].verts]
        lo = Vector([min(p[a] for p in P) for a in range(3)])
        hi = Vector([max(p[a] for p in P) for a in range(3)])
        c = (lo + hi) / 2
        hasp = abs(c.x) < .012 and hi.y < -D - .008 and lo.z > HB - .075 and hi.z > HB - .032
        n += 1
        if lo.z > HB - .012 or hasp:
            lid.update(part)
    print('[images] pièces', n, 'faces du couvercle', len(lid), 'sur', len(bm.faces))
    top = ob.copy()
    top.data = ob.data.copy()
    bpy.context.collection.objects.link(top)
    for o, keep in ((ob, False), (top, True)):
        b = bmesh.new()
        b.from_mesh(o.data)
        b.faces.ensure_lookup_table()
        bmesh.ops.delete(b, geom=[f for f in b.faces if (f.index in lid) != keep], context='FACES')
        b.to_mesh(o.data)
        b.free()
    bm.free()
    return top


def shoot(sc, name):
    os.makedirs(OUT, exist_ok=True)
    sc.render.filepath = os.path.join(OUT, name + '.webp')
    bpy.ops.render.render(write_still=True)
    print('[images]', name, '%d Ko' % (os.path.getsize(sc.render.filepath) / 1024))


def coffre():
    sc = scene()
    lid = split_lid(load('p_coffre')[0])
    mid = (0, 0, .47)
    lamp((-1.6, -2.2, 2.3), mid, 165, (1, .84, .66), 1.1)
    lamp((2.1, -1.2, 1.1), mid, 48, (.70, .82, 1), 1.4)
    lamp((.5, 2.0, 2.2), mid, 105, (1, .72, .45), .9)
    camera(sc, (1.15, -3.35, 1.72), (.015, .03, .475), 77, (800, 640))
    for name, deg in STATES:
        lid.matrix_world = Matrix.Translation(HINGE) @ Matrix.Rotation(math.radians(-deg), 4, 'X') @ Matrix.Translation(-HINGE)
        shoot(sc, 'coffre_' + name)


def mannequin():
    sc = scene()
    load('p_mannequin')
    mid = (0, 0, 1.15)
    lamp((-1.9, -2.6, 2.6), mid, 175, (1, .88, .74), 1.2)
    lamp((2.2, -1.6, 1.4), mid, 42, (.72, .83, 1), 1.5)
    lamp((.3, 2.2, 2.4), mid, 80, (1, .80, .60), 1.0)
    camera(sc, (0, -7.4, 1.18), (0, 0, .945), 75, (300, 840))
    sc.camera.data.sensor_fit, sc.camera.data.sensor_height = 'VERTICAL', 20
    shoot(sc, 'mannequin')


for w in want:
    {'coffre': coffre, 'mannequin': mannequin}[w]()
