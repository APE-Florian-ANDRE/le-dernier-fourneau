"""Anatomie et vêtements communs, à partir du squelette S (rig.human)."""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .sdf import Solid, Noise, coords, set_coords, normals, push, decimate, smooth
from .rig import unit
from . import geo

NZ = Noise(3)
A = np.array


def bvh(ob):
    me = ob.data
    return BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])


def onto(tree, O, d, off=0.0):
    """Rayon depuis O vers d ; renvoie (point, normale) ou None."""
    p, n, i, _ = tree.ray_cast(Vector(tuple(map(float, O))), Vector(tuple(map(float, unit(d)))))
    if p is None:
        return None
    p, n = A(p), A(n)
    if n @ unit(d) > 0:
        n = -n
    return p + n * off, n


def studs(ob, rays, r=0.008, k=7, off=0.0):
    """Rivets posés sur ob aux points visés par rays [(O, d)]."""
    t = bvh(ob)
    h = [onto(t, O, d, off) for O, d in rays]
    h = [q for q in h if q]
    return geo.rivets([q[0] for q in h], [q[1] for q in h], r, k)


def drape(tree, pts, center, off=0.004):
    """Projette des points sur la surface vue depuis l'extérieur vers center(p)."""
    out, nr = [], []
    for p in pts:
        c = center(p)
        d = unit(c - p)
        h = onto(tree, p - d * 0.6, d, off)
        if h is None:
            h = (A(p), -d)
        out.append(h[0]); nr.append(h[1])
    return A(out), A(nr)


def wrap_strap(ob, c, axis, u0, u1, width, thick, tilt=(0, 0, 0), n=40, off=0.002, r0=0.6, closed=True, inside=True):
    """Sangle qui épouse ob autour de l'axe passant par c. u0..u1 en tours (0 = devant), tilt : plan incliné."""
    t = bvh(ob)
    ax = unit(A(axis, float) + A(tilt, float))
    f = unit(A([0, -1.0, 0]) - ax * (A([0, -1.0, 0]) @ ax))
    s = np.cross(ax, f)
    P, Nn = [], []
    for u in np.linspace(u0, u1, n):
        d = f * math.cos(u * 2 * math.pi) + s * math.sin(u * 2 * math.pi)
        h = onto(t, c, d) if inside else None  # de l'intérieur : les bras ne gênent pas
        h = (h[0] + d * off, d) if h else onto(t, A(c) + d * r0, -d, off)
        if h:
            P.append(h[0]); Nn.append(d)
    P, Nn = A(P), A(Nn)
    if len(P) < 3:
        raise RuntimeError('sangle hors surface')
    # Une sangle tendue franchit les creux.
    rad = ((P - A(c)) * Nn).sum(1)
    for _ in range(12):
        m = (np.roll(rad, 1) + np.roll(rad, -1)) / 2
        if not closed:
            m[0], m[-1] = rad[0], rad[-1]
        rad = np.maximum(rad, m)
    P = P + Nn * (rad - ((P - A(c)) * Nn).sum(1))[:, None]
    return geo.strap('sangle', P, width, thick, Nn)


def torso(so, S, g=1.0, infl=0.0, belly=0.0, chest=1.0, k=0.035):
    H, J = S.H, S.j
    h = H
    f = infl
    so.ell(J['hips'] + A([0, .004 * h, -.004 * h]), A([.092, .068, .070]) * h * g + f, k)
    so.ell(J['spine'] + A([0, -.004 * h - belly * .4, .02 * h]), A([.078, .060, .085]) * h * g + f + A([belly * .55, belly * .75, belly * .3]), k)
    so.ell((J['chest'] * .55 + J['neck'] * .45) + A([0, .002 * h, -.012 * h]), A([.093 * chest, .069 * chest, .10]) * h * g + f, k)
    a, b = J['sh_l'], J['sh_r']
    so.cone(a * .82 + b * .18 + A([0, 0, -.012 * h]), b * .82 + a * .18 + A([0, 0, -.012 * h]), .050 * h * g + f, .050 * h * g + f, k)
    for n in 'lr':
        so.cone(J['neck'] + A([0, .012 * h, .01 * h]), J['sh_' + n] + A([0, 0, .012 * h]), .036 * h * g + f, .032 * h * g + f, k)
    return so


def arms(so, S, g=1.0, infl=0.0, to=1.0, k=0.02, side='lr'):
    H, J = S.H, S.j
    for n in side:
        a, b, c = J['sh_' + n], J['el_' + n], J['wr_' + n]
        so.ell(a + unit(b - a) * .022 * H, A([.041, .041, .046]) * H * g + infl, k)
        so.chain([(a, .036 * H * g + infl), (a * .5 + b * .5 + A([0, -.005 * H, 0]), .033 * H * g + infl), (b, .026 * H * g + infl)], k)
        e = b + (c - b) * to
        m = b + (c - b) * .3 * to
        so.chain([(b, .026 * H * g + infl), (m, .0285 * H * g + infl), (e, (.0285 + (.018 - .0285) * to) * H * g + infl)], k)
    return so


def legs(so, S, g=1.0, infl=0.0, k=0.025, to=1.0):
    H, J = S.H, S.j
    for n in 'lr':
        a, b, c = J['hip_' + n], J['kn_' + n], J['an_' + n]
        so.chain([(a + A([0, 0, .01 * H]), .054 * H * g + infl), (a * .55 + b * .45 + A([0, -.006 * H, 0]), .046 * H * g + infl), (b, .034 * H * g + infl)], k)
        cc = b * .68 + c * .32 + A([0, .010 * H, 0])
        e = b + (c - b) * to
        so.chain([(b, .034 * H * g + infl), (cc, .034 * H * g + infl), (e, .022 * H * g + infl)], k)
    return so


def folds(ob, amp=0.008, freq=7.0, stretch=(1.6, 1.6, .55), seed=0, joints=(), jamp=0.012, fine=0.3):
    """Plis : crêtes de bruit étirées ; plis d'écrasement autour des articulations."""
    P = coords(ob)
    q = P * A(stretch, np.float32) + seed * 3.3
    r = NZ.ridge(q + 0.10 * np.stack([NZ(P + 5, 6), NZ(P + 9, 6), NZ(P + 2, 6)], -1), freq, 1)
    r2 = NZ.ridge(q * 2.1 + 4, freq, 1)
    d = amp * (r - 0.4) + amp * fine * (r2 - .4)
    for c, ax, w in joints:
        ax = unit(ax)
        v = P - A(c, np.float32)
        t = v @ ax.astype(np.float32)
        m = np.exp(-(t / w) ** 2)
        d += jamp * m * (np.sin(t / w * 9 + 2.5 * NZ(P * 9 + seed, 1.0)) * 0.5)
    N_ = normals(ob)
    set_coords(ob, P + N_ * d[:, None].astype(np.float32))
    return ob


def shirt(S, g=1.0, infl=.016, belly=0.0, chest=1.0, to=1.0, vox=.009, tri=3600, amp=.008, seed=0, hem=None, neck=True, sleeves='lr', extra=None):
    """Tunique : buste + manches. hem : hauteur d'arrêt (sinon bassin)."""
    H, J = S.H, S.j
    w = max(abs(J['wr_l'][0]), .25 * H) + .12
    so = Solid((-w, min(-.26 * H - belly, J['neck'][1] - .16 * H - infl), .40 * H), (w, .24 * H, S.j['top'][2]), vox)
    torso(so, S, g, infl, belly, chest)
    if sleeves:
        arms(so, S, g, infl * .9, to, side=sleeves)
    if extra:
        extra(so)
    if neck:
        so.cone(J['neck'], J['head'], .036 * H + infl * .4, .034 * H + infl * .3, .03)
    if hem:
        so.cut((0, 0, hem), (0, 0, -1))
    for n in sleeves:
        d = unit(J['wr_' + n] - J['el_' + n])
        e = J['el_' + n] + (J['wr_' + n] - J['el_' + n]) * to
        so.cone(e + d * .005, e + d * .2, .05 * H, .05 * H, 0, op='sub')
    ob = so.mesh('tunique')
    js = []
    for n in sleeves:
        js += [(J['el_' + n], J['wr_' + n] - J['sh_' + n], .055 * H), (J['sh_' + n], J['el_' + n] - J['sh_' + n], .04 * H)]
    folds(ob, amp, seed=seed, joints=js, jamp=amp * 1.0)
    decimate(ob, tri)
    return dominant_uv(ob, S, ['spine', 'chest', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r'])


def trousers(S, g=1.0, infl=.020, vox=.009, tri=3000, amp=.009, seed=1, to=.93, baggy=0.0):
    H, J = S.H, S.j
    so = Solid((-.22 * H * g - .08, -.17 * H - .05, .02), (.22 * H * g + .08, .17 * H + .05, .64 * H), vox)
    so.ell(J['hips'] + A([0, .004 * H, -.012 * H]), A([.092, .070, .066]) * H * g + infl, .03)
    legs(so, S, g, infl, to=to)
    if baggy:
        for n in 'lr':
            so.ell(J['kn_' + n] * .8 + J['an_' + n] * .2 + A([0, 0, .0]), A([.040, .042, .07]) * H * g + infl + baggy, .04)
    ob = so.mesh('chausses')
    js = [(J['kn_' + n], (0, 0, 1), .075 * H) for n in 'lr'] + [(J['an_' + n] + A([0, 0, .06 * H]), (0, 0, 1), .05 * H) for n in 'lr']
    folds(ob, amp, seed=seed, joints=js, jamp=amp * .8)
    decimate(ob, tri)
    return dominant_uv(ob, S, ['hips', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r'])


def dominant_uv(ob, S, names):
    """duv cylindrique autour de l'os le plus proche."""
    P = coords(ob).astype(float)
    W = S.weights(P, names, .3)
    li, ls, lt = geo.loops(ob)
    c = np.add.reduceat(W[li], ls, axis=0)
    dom = c.argmax(1)
    out = np.zeros((len(li), 2), np.float32)
    fl = np.repeat(dom, lt)
    for i, n in enumerate(names):
        geo.axisuv(ob, S.b[n].head, S.b[n].tail, r=S.b[n].r * 1.1)
        u = np.empty(len(li) * 2, np.float32)
        ob.data.uv_layers['duv'].data.foreach_get('uv', u)
        m = fl == i
        out[m] = u.reshape(-1, 2)[m] + i * 0.77
    return geo._setuv(ob, out)


def boots(S, g=1.0, top=.20, vox=.007, tri=1500, r=.0, seed=2, wrap=True):
    """Paire de bottes de cuir et semelles. Renvoie [(objet, côté)] cuir, puis semelles."""
    H, J = S.H, S.j
    out, soles = [], []
    for n, sx in (('l', 1), ('r', -1)):
        an, ba, kn = J['an_' + n], J['ball_' + n], J['kn_' + n]
        toe = ba + A([sx * .002 * H, -.021 * H, .004 * H])
        so = Solid((an[0] - .13 * g - .03, toe[1] - .07 * g, -.02), (an[0] + .13 * g + .03, an[1] + .15 * g, top * H + .06), vox)
        T = an + (kn - an) * ((top * H - an[2]) / (kn[2] - an[2]))
        w = .036 * H * g + r
        so.chain([(an + A([0, .002, 0]), .031 * H * g + r), (an * .5 + T * .5 + A([0, .006 * H, 0]), w), (T, w * 1.08)], .02)
        so.cone(an + A([0, .004 * H, -.018 * H]), ba + A([0, 0, .012 * H]), .029 * H * g + r, .029 * H * g + r, .025)
        so.cone(an + A([0, -.012 * H, .004 * H]), an * .35 + ba * .65 + A([0, 0, .016 * H]), .026 * H * g + r, .025 * H * g + r, .03)   # cou-de-pied
        so.ell(an + A([0, .010 * H, -.012 * H]), A([.026, .026, .034]) * H * g + r, .02)   # talon
        so.cone(ba + A([0, 0, .012 * H]), toe + A([0, 0, .009 * H]), .029 * H * g + r, .024 * H * g + r, .02, flat=((0, 0, 1), .85))
        so.cut((0, 0, .012), (0, 0, -1))
        so.cut((0, 0, top * H), (0, .12, 1), wob=lambda G: .012 * NZ(G, 18))
        so.cone(T + A([0, 0, -.03]), T + A([0, 0, .1]), w * .80, w * .85, .004, op='sub')
        ob = so.mesh('botte')
        folds(ob, .004, 14, (1, 1, 1.6), seed, [(an + A([0, 0, .035 * H]), (0, .3, 1), .05 * H)], .010)
        decimate(ob, tri)
        geo.axisuv(ob, an, kn, .04 * H)
        out.append(ob)
        a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
        c0, c1 = (an[1] + .034 * H * g + r), toe[1] - .024 * H * g - r
        yy = (c0 + c1) / 2 + np.cos(a) * (c0 - c1) / 2
        k = (yy - c1) / (c0 - c1)
        ww = (.036 - .010 * np.abs(k - .25) * 1.4 - .007 * np.sin(k * math.pi) ** 2 * (k > .4)) * H * g + r
        cx = ba[0] * (1 - k) + an[0] * k
        prof = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .7
        P = np.stack([np.stack([cx + prof * ww * f, yy + np.cos(a) * dd, np.full_like(a, z)], -1) for f, dd, z in ((.90, -.004, .0), (.95, -.001, .004), (.95, -.001, .014), (.88, -.004, .020))])
        soles.append(geo.outward(geo.grid('semelle', P, True, cap=(True, True))))
    return out, soles


def fist(S, n, r=.017, s=1.0, vox=.0042, tri=1500, thick=0.0, cuff=0.0):
    """Main fermée sur un manche de rayon r, os weapon_n."""
    k = S.H / 1.8 * s
    M = S.b['weapon_' + n].M
    sg = 1 if n == 'r' else -1
    so = Solid(A([-.115, -.075, -.065]) * k - .01, A([.075, .08, .065]) * k + .01, vox)
    fist_sdf(so, k, r, sg, thick, .046 * S.H)
    if cuff:
        so.cone((-.05 * k, 0, 0), (-.10 * k, 0, 0), .034 * k + thick, (.036 + cuff) * k + thick, .012)
    ob = so.mesh('main')
    decimate(ob, tri)
    geo.axisuv(ob, (-.1, 0, 0), (0.05, 0, 0), .03)
    return geo.xf(ob, M)


FY = (.031, .0105, -.0100, -.0290)


def fist_sdf(so, k, r, sg, th=0.0, wd=.083, spread=1.0):
    """Doigts enroulés : X = phalanges, Y = pouce, dos de la main vers sg*Z."""
    p = lambda x, y, z: A([x * k, y * k, sg * z * k])
    rk = r / k
    b = rk + .012
    for i, y in enumerate(FY):
        fr = (.0098, .0102, .0096, .0084)[i]
        y = y * spread
        Ld = (1.0, 1.06, 1.0, .86)[i]
        q = [(-.040, y * .55, b * .75 + .004)]
        rr = [.0125]
        for a, e in ((22, 1.35), (88, 1.22), (158, 1.05), (222, .98)):
            R_ = (rk + fr) * e * (1 if a < 30 else Ld ** .5)
            q.append((R_ * math.sin(math.radians(a)), y, R_ * math.cos(math.radians(a))))
            rr.append(fr * (1.16 if a < 100 else 1.0 if a < 200 else .9))
        so.chain([(p(*c), w * k + th) for c, w in zip(q, rr)], .0035 * k)
    so.ell(p(-.030, 0, b * .62), A([.036, .040, .0165]) * k + th, .012 * k)
    so.ell(p(-.040, .020, .002), A([.026, .018, .017]) * k + th, .012 * k)
    so.chain([(p(-.046, .020, .002), .0150 * k + th), (p(-.020, .043, -rk * .6 - .004), .0125 * k + th), (p(.006, .046, -rk - .013), .0110 * k + th), (p(.026, .033, -rk - .012), .0092 * k + th)], .006 * k)
    so.cone(p(-.034, 0, .008), (-wd - .02, 0, 0), .026 * k + th, .0215 * k + th, .02 * k, flat=((0, 0, 1), .82))


def skirt(S, z0, z1, r0, r1, arc=(0, 1), n=44, m=9, thick=.006, wave=.012, waves=9, tear=.05, seed=0, sq=(1.0, .82), c=None, flare=1.0, freq=7):
    """Pan de tissu ou de cuir autour des hanches. arc en tours, 0 = devant, sens vers la gauche du personnage."""
    c = S.j['hips'][:2] if c is None else c
    full = arc[1] - arc[0] >= .999
    u = np.linspace(arc[0], arc[1], n, endpoint=not full)
    t = np.linspace(0, 1, m)
    hem = geo.ragged(u, seed, tear, freq)
    P = np.empty((m, n, 3))
    for j, tt in enumerate(t):
        r = r0 + (r1 - r0) * tt ** flare
        w = wave * tt * (np.sin(u * 2 * math.pi * waves + seed) + .6 * np.sin(u * 2 * math.pi * waves * 1.7 + seed * 2.1)) + .02 * tt * NZ(np.stack([u * 6 + seed, u * 0 + tt * 1.5, u * 0], -1).astype(np.float32), 1.0)
        a = u * 2 * math.pi
        P[j, :, 0] = c[0] + np.sin(a) * (r + w) * sq[0]
        P[j, :, 1] = c[1] - np.cos(a) * (r + w) * sq[1]
        P[j, :, 2] = z0 + (z1 + hem - z0) * tt
    ob = geo.grid('pan', P[::-1], full, thick)
    return geo.outward(ob)


def skirt_bind(S, z0, k=1.0):
    """Le pan suit les cuisses en bas, le bassin en haut."""
    J = S.j

    def f(P):
        zt, zk = z0, J['kn_l'][2]
        t = np.clip((zt - P[:, 2]) / (zt - zk), 0, 1.25)
        side = 1 / (1 + np.exp(-P[:, 0] / (.035 * S.H)))
        leg = np.clip(t * .85, 0, .85) * k
        low = np.clip((zk - P[:, 2]) / (.2 * S.H), 0, 1) * leg * .5
        return {'hips': 1 - leg, 'thigh_l': side * (leg - low), 'thigh_r': (1 - side) * (leg - low), 'shin_l': side * low, 'shin_r': (1 - side) * low}
    return f


def tube(ob_path, r, n=8, **k):
    return geo.sweep('tube', ob_path, r, n, **k)
