"""Surfaces paramétriques : grilles, tours, balayages, tôles découpées. Chaque pièce reçoit 'duv' en mètres."""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from .sdf import Noise, coords, set_coords

N0 = Noise(7)


def link(me, name):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def build(name, verts, faces, uvs=None):
    """uvs : par coin de face, même structure que faces."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    if uvs is not None:
        l = me.uv_layers.new(name='duv')
        l.data.foreach_set('uv', np.array([c for f in uvs for c in f], np.float32).ravel())
    me.update()
    ob = link(me, name)
    return ob


def grid(name, P, closed=False, thick=0.0, cap=(False, False), flip=False):
    """P[nv, nu, 3]. closed : dernière colonne reliée à la première. thick : épaisseur vers l'intérieur."""
    P = np.asarray(P, np.float64)
    nv, nu, _ = P.shape
    ring = np.concatenate([P, P[:, :1]], 1) if closed else P
    du = np.linalg.norm(np.diff(ring, axis=1), axis=-1)
    dv = np.linalg.norm(np.diff(P, axis=0), axis=-1)
    U = np.concatenate([np.zeros((nv, 1)), np.cumsum(du, 1)], 1)
    U = U - U[:, -1:] / 2
    Vv = np.concatenate([[0], np.cumsum(dv.mean(1))])
    V = np.repeat(Vv[:, None], ring.shape[1], 1)
    ncol = nu if closed else nu - 1
    verts = [P.reshape(-1, 3)]
    faces, uvs = [], []

    def shell(off, rev):
        for j in range(nv - 1):
            for i in range(ncol):
                k = (i + 1) % nu
                f = [off + j * nu + i, off + j * nu + k, off + (j + 1) * nu + k, off + (j + 1) * nu + i]
                t = [(U[j, i], V[j, i]), (U[j, i + 1], V[j, i + 1]), (U[j + 1, i + 1], V[j + 1, i + 1]), (U[j + 1, i], V[j + 1, i])]
                if rev:
                    f.reverse(); t.reverse()
                faces.append(f); uvs.append(t)
    shell(0, flip)
    if thick:
        gu = np.gradient(ring if not closed else np.concatenate([P[:, -1:], P, P[:, :1]], 1), axis=1)
        gu = gu[:, 1:-1] if closed else gu
        gv = np.gradient(P, axis=0)
        n = np.cross(gu, gv)
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        if flip:
            n = -n
        t = thick if np.isscalar(thick) else np.asarray(thick)[..., None]
        verts.append((P - n * t).reshape(-1, 3))
        o = nv * nu
        shell(o, not flip)

        def rim(a, b, ua, ub):
            f = [a, b, b + o, a + o]
            t4 = [ua, ub, (ub[0], ub[1] + 0.004), (ua[0], ua[1] + 0.004)]
            if not flip:
                f.reverse(); t4.reverse()
            faces.append(f); uvs.append(t4)
        for i in range(ncol):
            k = (i + 1) % nu
            rim(i, k, (U[0, i], 0), (U[0, i + 1], 0))
            rim((nv - 1) * nu + k, (nv - 1) * nu + i, (U[-1, i + 1], V[-1, 0]), (U[-1, i], V[-1, 0]))
        if not closed:
            for j in range(nv - 1):
                rim((j + 1) * nu, j * nu, (U[j + 1, 0], V[j + 1, 0]), (U[j, 0], V[j, 0]))
                rim(j * nu + nu - 1, (j + 1) * nu + nu - 1, (U[j, -1], V[j, 0]), (U[j + 1, -1], V[j + 1, 0]))
    else:
        for e, j in ((cap[0], 0), (cap[1], nv - 1)):
            if e and closed:
                f = [j * nu + i for i in range(nu)]
                c = P[j].mean(0)
                a = P[j, 0] - c
                a /= np.linalg.norm(a) + 1e-9
                b = P[j, nu // 4] - c
                b -= a * (b @ a)
                b /= np.linalg.norm(b) + 1e-9
                t = [((P[j, i] - c) @ a, (P[j, i] - c) @ b) for i in range(nu)]
                if (j == 0) != flip:
                    f.reverse(); t.reverse()
                faces.append(f); uvs.append(t)
    return build(name, np.concatenate(verts), faces, uvs)


def lathe(name, prof, n=32, wob=None, arc=None, thick=0.0, cap=(True, True)):
    """prof : [(rayon, z)] de bas en haut, normale vers l'extérieur."""
    a0, a1 = arc or (0, 2 * math.pi)
    closed = arc is None
    a = np.linspace(a0, a1, n, endpoint=not closed) - math.pi * 1.5
    pr = np.maximum(np.array(prof, float), [[0.0004, -99]])
    P = np.stack([np.stack([r * np.cos(a), r * np.sin(a), np.full(n, z)], -1) for r, z in pr])
    if wob is not None:
        P = wob(P)
    return grid(name, P, closed, thick, cap if not thick else (False, False))


def smooth_path(pts, n):
    """Catmull-Rom passant par pts, n points."""
    p = np.array(pts, float)
    e = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    t = np.linspace(0, len(p) - 1, n)
    i = np.minimum(t.astype(int), len(p) - 2)
    f = (t - i)[:, None]
    a, b, c, d = e[i], e[i + 1], e[i + 2], e[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def frames(path, up=None, closed=False):
    p = np.array(path, float)
    t = np.gradient(p, axis=0)
    if closed:
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    if up is not None:
        n = np.asarray(up, float) - t * (t @ np.asarray(up, float))[:, None]
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        return t, n, np.cross(t, n)
    r = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    n = np.empty_like(p)
    n[0] = np.cross(t[0], r) / np.linalg.norm(np.cross(t[0], r))
    for i in range(1, len(p)):
        q = n[i - 1] - t[i] * (n[i - 1] @ t[i])
        n[i] = q / np.linalg.norm(q)
    return t, n, np.cross(t, n)


def sweep(name, path, r, n=10, sq=(1, 1), up=None, cap=(True, True), power=2.0, closed=False):
    """Tube le long de path. r : scalaire ou liste ; sq : écrasement (normale, binormale) ; power > 2 : section carrée."""
    p = np.array(path, float)
    t, a, b = frames(p, up, closed)
    r = np.broadcast_to(np.asarray(r, float), (len(p),))
    th = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi / n * (power > 2)
    c, s = np.cos(th), np.sin(th)
    if power > 2:
        k = (np.abs(c) ** power + np.abs(s) ** power) ** (-1 / power)
        c, s = c * k, s * k
    P = p[:, None] + r[:, None, None] * (sq[0] * c[None, :, None] * a[:, None] + sq[1] * s[None, :, None] * b[:, None])
    if closed:
        P = np.concatenate([P, P[:1]])
        ob = grid(name, P, True)
        merge(ob, 1e-6)
        return ob
    return grid(name, P, True, cap=cap)


def strap(name, path, width, thick, up, n_edge=1):
    """Bande plate (sangle, cerclage). up : normale moyenne de la surface portée, constante ou par point."""
    p = np.array(path, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.broadcast_to(np.asarray(up, float), p.shape)
    u = u - t * (u * t).sum(1, keepdims=True)
    u = u / (np.linalg.norm(u, axis=1, keepdims=True) + 1e-9)
    s = np.cross(t, u)
    w = np.broadcast_to(np.asarray(width, float), (len(p),))[:, None]
    e = thick * 0.35
    P = np.stack([p - s * w / 2, p - s * (w / 2 - e) + u * thick, p + s * (w / 2 - e) + u * thick, p + s * w / 2], 1)
    P = np.concatenate([P, (p + s * w * 0.4 - u * thick * 0.3)[:, None], (p - s * w * 0.4 - u * thick * 0.3)[:, None]], 1)
    return outward(grid(name, P, True, cap=(True, True)))


def outward(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def merge(ob, d=1e-5):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def bevel(ob, w, seg=2, angle=30):
    from .sdf import apply
    m = ob.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = w, seg, 'ANGLE', math.radians(angle)
    m.harden_normals = False
    return apply(ob)


def plate(name, poly, thick, bev=0.0, seg=2, holes=(), sub=0.0):
    """Tôle découpée dans le plan XZ, épaisseur selon Y, centrée. poly : [(x, z)]."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -thick / 2, z)) for x, z in poly]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, thick, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(me, name)
    if bev:
        bevel(ob, bev, seg)
    return boxuv(ob)


def box(name, c, h, bev=0.004, seg=2, rot=None, taper=None):
    """h : demi-dimensions. taper : facteur xy en haut."""
    s = np.array([[x, y, z] for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)], float)
    if taper is not None:
        tx, ty = taper if isinstance(taper, (tuple, list)) else (taper, taper)
        s[4:, 0] *= tx
        s[4:, 1] *= ty
    v = s * np.array(h)
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    ob = build(name, v, f)
    if bev:
        bevel(ob, bev, seg)
    boxuv(ob)
    M = np.eye(4)
    if rot is not None:
        M[:3, :3] = rot
    M[:3, 3] = c
    return xf(ob, M)


def rivet(p, n, r=0.008, h=0.55, k=8):
    """Tête de rivet bombée."""
    ob = lathe('rivet', [(r, -r * 0.35), (r * 0.98, r * h * 0.25), (r * 0.66, r * h * 0.85), (r * 0.02, r * h)], k, cap=(False, False))
    return xf(ob, look(p, n))


def rivets(pts, nrm, r=0.008, k=7):
    return join([rivet(p, n, r, k=k) for p, n in zip(pts, nrm)], 'rivets')


def look(p, z, x=None):
    """Matrice 4x4 dont l'axe Z local suit z."""
    z = np.array(z, float) / np.linalg.norm(z)
    x = np.array(x if x is not None else ((1, 0, 0) if abs(z[0]) < 0.9 else (0, 1, 0)), float)
    x = x - z * (x @ z)
    x /= np.linalg.norm(x)
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, np.cross(z, x), z, p
    return M


def R(axis, deg):
    return np.array(Matrix.Rotation(math.radians(deg), 3, Vector(axis) if not isinstance(axis, str) else axis))


def M4(rot=None, p=(0, 0, 0), s=1.0):
    M = np.eye(4)
    if rot is not None:
        M[:3, :3] = rot
    M[:3, :3] *= s
    M[:3, 3] = p
    return M


def xf(ob, M):
    M = np.asarray(M, float)
    if M.shape == (3, 3):
        M = M4(M)
    c = coords(ob) @ M[:3, :3].T + M[:3, 3]
    if np.linalg.det(M[:3, :3]) < 0:
        ob.data.flip_normals()
    set_coords(ob, c)
    return ob


def warp(ob, fn):
    set_coords(ob, fn(coords(ob).astype(np.float64)))
    return ob


def dup(ob, M=None):
    o = link(ob.data.copy(), ob.name)
    return xf(o, M) if M is not None else o


def mirror(ob):
    return dup(ob, np.diag([-1.0, 1, 1]))


def join(obs, name=None):
    obs = [o for o in obs if o]
    if len(obs) == 1:
        if name:
            obs[0].name = name
        return obs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    if name:
        obs[0].name = name
    return obs[0]


def subdiv(ob, n=1, simple=False):
    from .sdf import apply
    m = ob.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = n
    m.subdivision_type = 'SIMPLE' if simple else 'CATMULL_CLARK'
    return apply(ob)


def loops(ob):
    me = ob.data
    li = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', li)
    ls = np.empty(len(me.polygons), np.int32)
    lt = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('loop_start', ls)
    me.polygons.foreach_get('loop_total', lt)
    return li, ls, lt


def _setuv(ob, uv, name='duv'):
    l = ob.data.uv_layers.get(name) or ob.data.uv_layers.new(name=name)
    l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    return ob


def boxuv(ob):
    """Projection cubique par face."""
    me = ob.data
    li, ls, lt = loops(ob)
    n = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('normal', n)
    ax = np.repeat(np.abs(n.reshape(-1, 3)).argmax(1), lt)
    P = coords(ob)[li]
    u = np.where(ax == 0, P[:, 1], P[:, 0])
    v = np.where(ax == 2, P[:, 1], P[:, 2])
    return _setuv(ob, np.stack([u, v], 1))


def axisuv(ob, a, b, r=None):
    """Projection cylindrique autour de l'axe a→b ; couture à l'arrière (+Y)."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    fr = np.array([0, -1.0, 0]) if abs(d[1]) < 0.9 else np.array([0, 0, 1.0])
    fr = fr - d * (fr @ d)
    fr /= np.linalg.norm(fr)
    sd = np.cross(d, fr)
    li, ls, lt = loops(ob)
    q = coords(ob).astype(float) - a
    v = q @ d
    x, y = q @ fr, q @ sd
    rad = np.hypot(x, y)
    rm = r or float(np.median(rad))
    th = np.arctan2(y, x)[li]
    first = np.repeat(th[ls], lt)
    th = np.where(th - first > np.pi, th - 2 * np.pi, np.where(th - first < -np.pi, th + 2 * np.pi, th))
    return _setuv(ob, np.stack([th * rm, v[li]], 1))


def attr(ob, name, vals):
    a = ob.data.attributes.get(name) or ob.data.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.asarray(vals, np.float32))


def curve_link(L=0.05, W=0.034, r=0.006, n=10, k=6):
    """Maillon de chaîne, grand axe selon Z."""
    h = L / 2 - W / 2
    pts = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        pts.append((math.cos(a) * (W / 2 - r), 0, math.sin(a) * (W / 2 - r) + (h if math.sin(a) > 0 else -h)))
    return sweep('maillon', pts, r, k, up=(0, 1, 0), closed=True)


def chain(path_pts, L=0.05, W=0.034, r=0.006, n=10, k=6, name='chaine'):
    """Pose des maillons à pas constant le long d'une courbe. Renvoie (objet, centres)."""
    p = smooth_path(path_pts, 200)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    pitch = L - 2 * r * 1.05
    cnt = max(1, int(s[-1] / pitch))
    c = np.stack([np.interp((np.arange(cnt) + 0.5) * s[-1] / cnt, s, p[:, i]) for i in range(3)], 1)
    t = np.gradient(c, axis=0) if cnt > 1 else (p[-1:] - p[:1])
    base = curve_link(L, W, r, n, k)
    out = []
    for i in range(cnt):
        M = look(c[i], t[i], (0.3, 1, 0.2)) @ M4(R('Z', 90 * (i % 2) + 8 * math.sin(i * 2.3)))
        out.append(dup(base, M))
    bpy.data.objects.remove(base)
    return join(out, name), c


def ragged(u, seed=0, amp=0.04, freq=9):
    """Bord déchiré : dents irrégulières, 0..amp."""
    u = np.asarray(u, float)
    a = np.abs(((u * freq + seed * 0.37) % 1) * 2 - 1)
    q = np.stack([u * freq * 0.7 + seed, np.full_like(u, seed * 1.7), np.zeros_like(u)], -1).astype(np.float32)
    n = N0(q, 1.0, 3)
    return amp * (0.45 * a + 0.55 * (n * 0.5 + 0.5)) * (0.6 + 0.8 * np.abs(N0(q * 0.31, 1.0)))
