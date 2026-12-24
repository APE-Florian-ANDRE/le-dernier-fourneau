"""Squelettes, poids et conversion vers une armature Blender. Repère : regard -Y, haut +Z, gauche +X."""
import numpy as np
import bpy
from mathutils import Matrix
from .sdf import coords


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-12)


def basis(y, x):
    """Repère direct : colonne Y = y, X le plus proche de x."""
    y = unit(y)
    x = np.asarray(x, float)
    x = unit(x - y * (x @ y))
    return np.stack([x, y, np.cross(x, y)], 1)


class Bone:
    def __init__(s, name, parent, head, tail, r, x=None, rot=None):
        s.name, s.parent, s.head, s.tail, s.r = name, parent, np.array(head, float), np.array(tail, float), r
        d = s.tail - s.head
        s.len = float(np.linalg.norm(d))
        s.rot = rot if rot is not None else basis(d, x if x is not None else ((1, 0, 0) if abs(unit(d)[0]) < 0.95 else (0, 1, 0)))
        s.M = np.eye(4)
        s.M[:3, :3], s.M[:3, 3] = s.rot, s.head


class Skel:
    def __init__(s):
        s.b = {}
        s.j = {}

    def add(s, name, parent, head, tail, r=0.06, **k):
        s.b[name] = Bone(name, parent, head, tail, r, **k)
        return s.b[name]

    def order(s):
        return list(s.b.values())

    # --- poids ---
    def weights(s, P, names, soft=0.35):
        bs = [s.b[n] for n in names]
        D = np.empty((len(P), len(bs)))
        for i, b in enumerate(bs):
            d = b.tail - b.head
            t = np.clip((P - b.head) @ d / max(d @ d, 1e-9), 0, 1)
            D[:, i] = np.linalg.norm(P - b.head - t[:, None] * d, axis=1) / b.r
        m = D.min(1, keepdims=True)
        return np.exp(-np.maximum(D - m, 0) / soft * 1.6)

    def bind(s, ob, bones, soft=0.35, it=10, only=4):
        """bones : nom (rigide), liste (poids lissés) ou fonction(P) -> {nom: poids}."""
        if s.b == {}:
            return
        P = coords(ob).astype(float)
        if isinstance(bones, str):
            ob.vertex_groups.new(name=bones).add(range(len(P)), 1.0, 'REPLACE')
            return
        if callable(bones):
            w = bones(P)
            names = list(w)
            W = np.stack([np.broadcast_to(w[n], (len(P),)) for n in names], 1).astype(float)
        else:
            names = list(bones)
            W = s.weights(P, names, soft)
        W /= W.sum(1, keepdims=True) + 1e-12
        if it and len(names) > 1:
            e = np.empty(len(ob.data.edges) * 2, np.int32)
            ob.data.edges.foreach_get('vertices', e)
            e = e.reshape(-1, 2)
            deg = np.bincount(e.ravel(), minlength=len(P))[:, None] + 1e-9
            for _ in range(it):
                A = np.zeros_like(W)
                np.add.at(A, e[:, 0], W[e[:, 1]])
                np.add.at(A, e[:, 1], W[e[:, 0]])
                W = np.where(deg > 0.5, W * 0.5 + A / deg * 0.5, W)
        if W.shape[1] > only:
            th = np.sort(W, 1)[:, -only][:, None]
            W = np.where(W >= th, W, 0)
        W[W < 0.02] = 0
        W /= W.sum(1, keepdims=True)
        q = np.round(W * 100).astype(int)
        for i, n in enumerate(names):
            g = ob.vertex_groups.new(name=n)
            for val in np.unique(q[:, i]):
                if val:
                    g.add(np.nonzero(q[:, i] == val)[0].tolist(), val / 100, 'REPLACE')

    # --- armature ---
    def armature(s, name):
        ad = bpy.data.armatures.new(name + '_rig')
        arm = bpy.data.objects.new(name + '_rig', ad)
        bpy.context.scene.collection.objects.link(arm)
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = arm
        arm.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        for b in s.order():
            e = ad.edit_bones.new(b.name)
            e.head, e.tail = (0, 0, 0), (0, max(b.len, 0.02), 0)
            e.matrix = Matrix(b.M.tolist())
            if b.parent:
                e.parent = ad.edit_bones[b.parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for b in s.order():
            b.M = np.array(ad.bones[b.name].matrix_local)
        return arm


SIDES = (('l', 1), ('r', -1))


def human(H=1.8, shoulder=1.0, arm=1.0, leg=1.0, hunch=0.0, stance=1.0, girth=1.0, neck=1.0, headk=1.0):
    """Squelette humain commun (pose en A). Les articulations sont dans .j."""
    s = Skel()
    J = s.j
    lz = lambda k: k * H * (1 + (leg - 1) * (k / 0.53 if k < 0.53 else 1) * 1.0)
    dz = lz(0.53) - 0.53 * H
    hz = lambda k: k * H + dz * (1 if k >= 0.53 else 0)
    y = lambda k: -hunch * H * max(0, k - 0.60) ** 1.5 * 2.2
    p = lambda x, yy, k: np.array([x * H, yy * H + y(k), hz(k)])
    J['hips'], J['spine'], J['chest'] = p(0, 0.0, .535), p(0, -0.004, .605), p(0, 0.004, .690)
    J['neck'], J['head'] = p(0, 0.012, .822), p(0, -0.002, .822 + .048 * neck)
    J['top'] = J['head'] + np.array([0, -0.004 * H, (0.13 * headk) * H])
    s.H, s.girth, s.headk = H, girth, headk
    g = girth
    s.add('hips', None, J['hips'], J['spine'], .085 * H * g)
    s.add('spine', 'hips', J['spine'], J['chest'], .080 * H * g)
    s.add('chest', 'spine', J['chest'], J['neck'], .088 * H * g)
    s.add('neck', 'chest', J['neck'], J['head'], .036 * H)
    s.add('head', 'neck', J['head'], J['top'], .055 * H * headk)
    for n, sx in SIDES:
        sh = p(sx * .108 * shoulder, .010, .806)
        cl = p(sx * .018, -.022, .795)
        d = unit([sx * .70, .04, -.71])
        el = sh + d * .172 * H * arm
        wr = el + unit([sx * .66, -.12, -.74]) * .150 * H * arm
        J['clav_' + n], J['sh_' + n], J['el_' + n], J['wr_' + n] = cl, sh, el, wr
        f = unit(wr - el)
        J['f_' + n] = f
        J['grip_' + n] = wr + f * .046 * H
        s.add('clavicle_' + n, 'chest', cl, sh, .045 * H * g)
        s.add('upperarm_' + n, 'clavicle_' + n, sh, el, .032 * H * g)
        s.add('forearm_' + n, 'upperarm_' + n, el, wr, .025 * H * g)
        s.add('hand_' + n, 'forearm_' + n, wr, wr + f * .09 * H, .024 * H)
        # Objet tenu : Y vers l'avant (côté pouce), X = direction des phalanges.
        gp = J['grip_' + n]
        s.add('weapon_' + n, 'hand_' + n, gp, gp + np.array([0, -.1, 0]), .02 * H, rot=basis((0, -1, 0), f))
        hp = p(sx * .050 * (0.6 + 0.4 * g), .004, .515)
        # Jambes d'aplomb : chevilles sous les hanches, genoux dans l'axe, pieds presque parallèles.
        an = np.array([hp[0] * (.88 + .30 * (stance - 1)), .012 * H, .046 * H])
        kn = hp * .47 + an * .53 + np.array([-sx * .001 * H, -.012 * H, 0])
        kn[2] = lz(.283)
        ball = np.array([an[0] + sx * .007 * H, -.068 * H, .014 * H])
        J['hip_' + n], J['kn_' + n], J['an_' + n], J['ball_' + n] = hp, kn, an, ball
        s.add('thigh_' + n, 'hips', hp, kn, .050 * H * g)
        s.add('shin_' + n, 'thigh_' + n, kn, an, .034 * H * g)
        s.add('foot_' + n, 'shin_' + n, an, ball, .030 * H)
        s.add('toe_' + n, 'foot_' + n, ball, ball + np.array([0, -.045 * H, 0]), .026 * H)
    return s


ARM = lambda n: ['clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n]
LEG = lambda n: ['hips', 'thigh_' + n, 'shin_' + n, 'foot_' + n, 'toe_' + n]
TORSO = ['hips', 'spine', 'chest', 'neck']
UPPER = TORSO + ['clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r']
LOWER = ['hips', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r']
