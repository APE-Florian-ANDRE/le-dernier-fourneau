"""Équipement commun des Sourds : capuches, tabliers, bavettes, épaulières, cordes, sacoches, ceinturons."""
import math
import numpy as np
from . import geo
from .sdf import Solid, Noise, coords, decimate, push
from .body import bvh, onto, drape, folds, wrap_strap, NZ
from .rig import unit

A = np.array


def hc(S):
    """Centre du crâne et rayons."""
    q = S.H * getattr(S, 'headk', 1.0)
    return S.j['head'] + A([0, -.006, .062]) * q, A([.044, .056, .068]) * q


def hood(S, face=True, infl=.016, drop=.055, vox=.008, tri=2200, seed=5, point=0.0, amp=.006, open_=1.0, shoulders=1.0, wide=1.0):
    """Capuche et collet sur les épaules, ouverture au visage."""
    c, r = hc(S)
    H, J = S.H, S.j
    so = Solid(c - A([.30, .30, .40]), c + A([.30, .32, .22 + point]), vox)
    so.ell(c + A([0, .008, .004]), r + infl, .02)
    if point:
        so.chain([(c + A([0, .03, r[2] * .7]), .06), (c + A([0, .10, r[2] * .75 + point * .5]), .035), (c + A([0, .17, r[2] * .5 + point * .4]), .012)], .05)
    so.cone(c + A([0, .015, -.03]), J['neck'] + A([0, .01, 0]), r[0] + infl * .7, .056 * H, .05)
    if shoulders:
        for n in 'lr':
            so.cone(J['neck'] + A([0, .008, -.01]), J['sh_' + n] * (1 - .12) + J['neck'] * .12 + A([0, 0, .004]), .060 * H * S.girth * wide, .052 * H * S.girth * wide, .05)
        so.cone(J['neck'], J['neck'] + A([0, -.03, -drop * H]), .060 * H * S.girth * wide, .075 * H * S.girth * wide, .05)
        so.cone(J['neck'], J['neck'] + A([0, .05, -drop * H]), .060 * H * S.girth * wide, .075 * H * S.girth * wide, .05)
    if face:
        so.ell(c + A([0, -r[1] * 1.15, -.012]), A([r[0] * .92 * open_, r[1] * .95, r[2] * .98 * open_]), .015, op='sub')
    so.cut(J['neck'] + A([0, 0, -drop * H]), (0, 0, -1), wob=lambda G: .035 * NZ(G * A([1, 1, .2], np.float32), 13, 2) - .02 * (np.abs(G[..., 0]) / (.1 * H)) ** 2)
    ob = so.mesh('capuche')
    folds(ob, amp, 9, (1.2, 1.2, 1.0), seed, [(J['neck'] + A([0, 0, .02]), (0, .2, 1), .06)], amp * 1.8)
    decimate(ob, tri)
    geo.axisuv(ob, J['neck'] - A([0, 0, .1]), c + A([0, 0, .1]), .09)
    return ob


HOOD_BIND = lambda S: (lambda P: _hoodw(S, P))


def _hoodw(S, P):
    J = S.j
    z0, z1 = J['neck'][2] + .012 * S.H, J['head'][2] + .025 * S.H
    k = np.clip((P[:, 2] - z0) / (z1 - z0), 0, 1)
    k = k * k * (3 - 2 * k)
    s = np.clip((np.abs(P[:, 0]) - .05 * S.H) / (.07 * S.H), 0, 1) * (1 - k) * .75
    l = P[:, 0] > 0
    return {'head': k * .9, 'neck': k * .1 + (1 - k) * .15, 'chest': (1 - k) * .85 - s * .85, 'clavicle_l': s * l * .85, 'clavicle_r': s * ~l * .85}


def bib(S, shirt, z0, z1, w0, w1, off=.006, thick=.006, nx=14, nz=14, front=True, seed=0, tear=.0):
    """Bavette plaquée sur le buste. w0 en bas, w1 en haut."""
    t = bvh(shirt)
    P = []
    y0 = -1.0 if front else 1.0
    x = np.linspace(-1, 1, nx)
    hem = geo.ragged(x * .5 + .5, seed, tear, 5)
    for k in np.linspace(0, 1, nz):
        z = z0 + (z1 - z0) * k
        w = w0 + (w1 - w0) * k ** 1.3
        row = []
        for i, q in enumerate(x):
            h = onto(t, (q * w, y0, z - hem[i] * (k > .98)), (0, -y0, 0), off)
            row.append(h[0] if h is not None else A([q * w, np.nan, z]))
        row = A(row)
        bad = np.isnan(row[:, 1])
        if bad.all():
            continue
        row[bad, 1] = np.interp(x[bad], x[~bad], row[~bad, 1])
        P.append(row)
    P = A(P)
    for _ in range(3):  # le cuir se tend sur les creux
        P[:, 1:-1, 1] = np.minimum(P[:, 1:-1, 1], (P[:, :-2, 1] + P[:, 2:, 1]) / 2) if front else np.maximum(P[:, 1:-1, 1], (P[:, :-2, 1] + P[:, 2:, 1]) / 2)
    return geo.outward(geo.grid('bavette', P, thick=thick, flip=front))


def pauldron(S, n, lames=3, r=.115, size=1.0, drop=.055, thick=.006, tilt=20, spread=95, ridge=.006, back=0):
    """Spallière à lames superposées, rigides au bras/clavicule."""
    J = S.j
    sx = 1 if n == 'l' else -1
    sh = J['sh_' + n] + A([sx * .008, 0, .004]) * S.H
    out = []
    for i in range(lames):
        rr = r * size * (1 + .05 * i)
        a = np.linspace(-spread, spread, 13) * math.pi / 180
        rows = []
        th0 = 8 + i * 27
        for th in np.linspace(th0, th0 + 37, 5) * math.pi / 180:
            rad = rr * math.sin(th)
            edge = ridge * (th > math.radians(th0 + 33))
            p = np.stack([np.cos(a) * (rad + edge), np.sin(a) * (rad + edge) * 1.05, np.full(13, rr * math.cos(th)) - i * drop * .28], 1)
            rows.append(p)
        ob = geo.outward(geo.grid('lame', A(rows), thick=thick))
        Rr = geo.R('Y', sx * tilt) @ np.diag([sx, 1.0, 1.0])
        geo.xf(ob, geo.M4(Rr, sh + A([0, 0, -.045 * size])))
        t = bvh(ob)
        riv = []
        for q in (-.72, 0, .72):
            aa = q * math.radians(spread)
            th = math.radians(th0 + 24)
            d = Rr @ A([math.cos(aa) * math.sin(th), math.sin(aa) * math.sin(th), math.cos(th)])
            o = sh + A([0, 0, -.045 * size])
            h = onto(t, o + d * .5, -d)
            if h:
                riv.append(geo.rivet(h[0], h[1], .0075 * size, k=7))
        out.append((ob, geo.join(riv, 'riv') if riv else None))
    return out


def belt(S, ob, z, width=.045, thick=.006, tilt=(0, .06, 0), buckle=True, off=.003, inside=True):
    c = A([S.j['hips'][0], S.j['hips'][1], z])
    st = wrap_strap(ob, c, (0, 0, 1), 0, 1, width, thick, tilt, 44, off, inside=inside)
    parts = [st]
    if buckle:
        t = bvh(st)
        h = onto(t, (0, -1, z), (0, 1, 0), .004)
        if h:
            w = width * .62
            pts = [(-w, 0, -w), (w, 0, -w), (w, 0, w), (-w, 0, w)]
            b = geo.sweep('boucle', geo.smooth_path(pts + pts[:1], 21)[:-1], .0045, 7, up=(0, 1, 0), closed=True)
            pin = geo.sweep('ardillon', [(-w, 0, 0), (0, -.004, 0), (w * 1.05, -.002, 0)], .0035, 6)
            parts.append(geo.xf(geo.join([b, pin]), geo.M4(p=h[0])))
    return parts


def pouch(p, n, w=.07, h=.085, d=.04, seed=0):
    """Sacoche de cuir pendue à la ceinture. n : normale sortante."""
    b = geo.box('sac', (0, 0, 0), (w / 2, d / 2, h / 2), .012, 3, taper=(.85, .8))
    geo.subdiv(b, 1)
    f = geo.box('rabat', (0, -d * .52, h * .18), (w / 2 * .98, .004, h * .30), .003, 2)
    g = geo.rivet((0, -d * .52 - .004, -h * .02), (0, -1, 0), .007)
    M = np.eye(4)
    y = -unit(A([n[0], n[1], 0]))
    M[:3, 1], M[:3, 2], M[:3, 0] = y, (0, 0, 1), np.cross(y, (0, 0, 1))
    M[:3, 3] = p
    return geo.xf(geo.join([b, f]), M), geo.xf(g, M)


def rope_coil(ob, c, axis, turns=3, r=.011, tilt=(0, 0, 0), gap=.021, n=46, off=.012):
    """Tours de corde en bandoulière autour de ob."""
    t = bvh(ob)
    ax = unit(axis)
    f = unit(A([0, -1.0, 0]) - ax * (A([0, -1.0, 0]) @ ax))
    s = np.cross(ax, f)
    out = []
    for k in range(turns):
        P, last = [], None
        for u in np.linspace(0, 1, n, endpoint=False):
            a = u * 2 * math.pi
            d = f * math.cos(a) + s * math.sin(a)
            o = A(c) + ax * ((k - (turns - 1) / 2) * gap + .006 * math.sin(a * 3 + k * 2))
            h = onto(t, o, d) or onto(t, o + d * .7, -d)
            rad = (h[0] - o) @ d + off + .004 * math.sin(a * 2 + k) if h else .2
            P.append((o, d, rad))
        rad = A([q[2] for q in P])
        for _ in range(8):
            rad = np.maximum(rad, (np.roll(rad, 1) + np.roll(rad, -1)) / 2)
        out.append(geo.sweep('corde', [q[0] + q[1] * w for q, w in zip(P, rad)], r, 6, closed=True))
    return geo.join(out, 'corde')


def bracer(S, n, k0=.35, k1=.92, r=.032, thick=.004, flare=.006, rows=5, cols=20):
    """Brassard ou bande autour de l'avant-bras."""
    a, b = S.j['el_' + n], S.j['wr_' + n]
    P = []
    M = geo.look(a, b - a, (0, 1, 0))
    L = np.linalg.norm(b - a)
    for k in np.linspace(k0, k1, rows):
        e = abs((k - k0) / (k1 - k0) * 2 - 1) ** 6 * flare
        th = np.linspace(0, 2 * math.pi, cols, endpoint=False)
        rr = r * (1.12 - .30 * k) + e
        P.append(np.stack([np.cos(th) * rr, np.sin(th) * rr, np.full(cols, k * L)], 1))
    return geo.xf(geo.outward(geo.grid('brassard', A(P), True, thick)), M)


def curved_blade(path, width, t=.005, nick=.0, edge=1, seed=0, tip=True):
    """Lame plate dans le plan XZ le long de path [(x, z)] ; fil du côté edge (gauche du sens de marche si +1)."""
    p = np.array([(x, 0, z) for x, z in path], float)
    n = len(p)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.stack([-d[:, 2], 0 * d[:, 0], d[:, 0]], 1) * edge
    w = np.broadcast_to(np.asarray(width, float), (n,)).copy()
    q = np.stack([np.arange(n) * .9 + seed, np.zeros(n), np.zeros(n)], 1).astype(np.float32)
    nk = nick * (np.abs(NZ(q, 1.0, 2)) + 3 * np.maximum(NZ(q + 9, 1.0) - .5, 0))
    U = A([-.5, -.46, -.2, .12, .34, .5])
    Y = A([.55, .9, 1.0, .85, .35, .03])
    F = A([0, 0, 0, .25, .85, 1.0])
    P, f = [], []
    for i in range(n):
        tt = t * (1 if not tip else min(1, (n - 1 - i) / (n * .18) + .08))
        u = U * w[i]
        u[-1] -= nk[i]
        top = p[i] + s[i] * u[:, None] + A([0, 1, 0]) * (Y * tt)[:, None]
        bot = p[i] + s[i] * u[::-1][:, None] - A([0, 1, 0]) * (Y[::-1] * tt)[:, None]
        P.append(np.concatenate([top, bot]))
        f += list(F) + list(F[::-1])
    ob = geo.outward(geo.grid('lame', A(P), True, cap=(True, True)))
    geo.attr(ob, 'fil', f[:len(ob.data.vertices)])
    return ob


def head_piece(S, ob):
    """Place une pièce de tête modelée autour de l'origine pour une taille de 1,80 m."""
    return geo.xf(ob, geo.M4(p=hc(S)[0], s=S.H / 1.8))


def head_rays(S, pts):
    """[(x, y, z)] en repère de tête (1,80 m) : rayons horizontaux vers l'intérieur. y=None : de face."""
    c, q = hc(S)[0], S.H / 1.8
    out = []
    for x, y, z in pts:
        if y is None:
            out.append(((c[0] + x * q, c[1] - .6, c[2] + z * q), (0, 1, 0)))
        else:
            sx = 1 if x > 0 else -1
            out.append(((c[0] + sx * .6, c[1] + y * q, c[2] + z * q), (-sx, 0, 0)))
    return out


def cape_bind(S):
    """Cape : clavicules et buste en haut, reins et bassin en bas."""
    J = S.j

    def f(P):
        zs, zc, zh = J['neck'][2], J['chest'][2], J['hips'][2]
        lo = np.clip((zc - P[:, 2]) / (zc - zh), 0, 1)
        ll = np.clip((zh - P[:, 2]) / (.35 * S.H), 0, .6)
        side = 1 / (1 + np.exp(-P[:, 0] / (.05 * S.H)))
        out = np.clip((np.abs(P[:, 0]) - .07 * S.H) / (.08 * S.H), 0, .55) * (1 - lo)
        return {'chest': (1 - lo) * (1 - out), 'spine': lo * (1 - lo) + 1e-4, 'hips': lo * lo * (1 - ll),
                'clavicle_l': out * (P[:, 0] > 0), 'clavicle_r': out * (P[:, 0] <= 0), 'thigh_l': lo * lo * ll * side, 'thigh_r': lo * lo * ll * (1 - side)}
    return f


def cape(S, z1, arc=(.2, .8), r0=.10, r1=.24, n=40, m=12, tear=.16, seed=0, sq=(1.0, .85), waves=7, wave=.02, thick=.005, freq=11, y=.0, mid=None):
    """Cape partant du cou, passant sur les épaules puis tombant."""
    J, H = S.j, S.H
    u = np.linspace(arc[0], arc[1], n)
    zt = J['neck'][2] + .012 * H
    sh = J['sh_l'][2] + .034 * H
    shr = mid or (abs(J['sh_l'][0]) + .045 * H)
    hem = geo.ragged(u, seed, tear, freq)
    P = np.empty((m, n, 3))
    spz = [J['hips'][2], J['spine'][2], J['chest'][2], J['neck'][2]]
    spy = [J['hips'][1] + .02 * H, J['spine'][1] + .02 * H, J['chest'][1] + .015 * H, J['neck'][1]]
    for j, t in enumerate(np.linspace(0, 1, m)):
        a = u * 2 * math.pi
        if t < .28:
            q = t / .28
            r = r0 + (shr - r0) * q
            z = zt + (sh - zt) * q ** 1.6
            zz = np.full(n, z)
            sy = sq[1]
        else:
            q = (t - .28) / .72
            r = shr + (r1 - shr) * q + .012 * math.sin(q * math.pi)
            zz = sh + (z1 + hem - sh) * (q ** .92) - .02
            sy = sq[1]
        w = wave * min(t * 1.6, 1) * (np.sin(a * waves + seed) + .5 * np.sin(a * waves * 1.9 + seed * 2)) + .025 * t * NZ(np.stack([u * 7 + seed, 0 * u + t * 2, 0 * u], -1).astype(np.float32), 1.0)
        sxy = np.abs(np.sin(a))
        rr = r * (sxy * 1.0 + (1 - sxy) * (.60 if t < .28 else .60 + .25 * q))
        P[j, :, 0] = np.sin(a) * (rr + w) * sq[0]
        P[j, :, 1] = np.interp(zz, spz, spy) + y - np.cos(a) * (rr + w) * sy
        P[j, :, 2] = zz
    return geo.outward(geo.grid('cape', P[::-1], False, thick))
