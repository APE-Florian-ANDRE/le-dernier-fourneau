"""Bouclier en écu : planches bombées, tôle rivetée, cerclage, umbo en gueule de fourneau à ailettes."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.body import bvh, onto
from lib.sdf import Noise

A = np.array
W, T, B = .30, .36, .42  # demi-largeur, haut, bas


def half(z):
    """Demi-largeur de l'écu à la hauteur z."""
    if z > 0:
        k = z / T
        return W * (1 - .10 * k ** 2)
    k = -z / B
    return W * math.sqrt(max(0, 1 - k ** 2.1)) * (1 - .10 * k)


def dome(x, z):
    """Avancée de la face (vers -Y Blender)."""
    return -.060 - .062 * (1 - (x / .34) ** 2) - .022 * (1 - (z / .48) ** 2)


def surface(nx, nz, off, k=1.0, wob=0.0):
    nzs = Noise(5)
    zs = np.concatenate([np.linspace(-B * k, -B * .80 * k, 10)[:-1], np.linspace(-B * .80 * k, T * k, nz - 9)])
    P = []
    for z in zs:
        h = max(half(z / k) * k, .012)
        x = np.linspace(-1, 1, nx) * h
        zz = z + (.028 * k * (1 - (x / W) ** 2) if z > 0 else 0) * max(0, z / T) ** 2
        zz = zz + 0 * x
        q = np.stack([x * 9, zz * 9, 0 * x], 1).astype(np.float32)
        P.append(np.stack([x, dome(x, zz) + off + wob * nzs(q, 1.0, 2), zz], 1))
    return A(P)


def outline(n, k=1.0, off=0.0):
    P = surface(41, 60, off, k)
    e = np.concatenate([P[:, 0], P[-1, 1:-1], P[::-1, -1], P[0, ::-1][1:-1]])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([e, e[:1]]), axis=0), axis=1))])
    e = np.concatenate([e, e[:1]])
    s = np.linspace(0, d[-1], n, endpoint=False)
    return np.stack([np.interp(s, d, e[:, i]) for i in range(3)], 1)


def build():
    k = Kit('w_bouclier', 2048, maxtri=14900)
    wd = mats.wood('planches', (.13, .070, .034), plank=.085, soot=.5, wear=.5)
    face = mats.iron('tole', (.105, .100, .100), rust=.36, wear=1.0, soot=.5, edge=.0025, rough=.46)
    ir = mats.iron('cercle', (.17, .16, .15), rust=.30, wear=1.2, soot=.45, edge=.0025, rough=.40)
    br = mats.bronze('umbo', (.42, .24, .10), patina=.45, soot=.6, edge=.002)
    le = mats.leather('sangle', (.085, .042, .022), wear=.7, mud=0, edge=.002)
    # bois vu de dos, tôle devant
    k.add(geo.outward(geo.grid('planches', surface(22, 26, .009, .985), thick=.012, flip=False)), wd, den=.75)
    F = geo.outward(geo.grid('tole', surface(30, 38, -.003, .99, .0022), thick=.0025))
    k.add(F, face)
    t = bvh(F)
    rim = outline(104)
    k.add(geo.sweep('cercle', rim, .0085, 8, (1, 1.35), up=(0, 1, 0), closed=True), ir)
    fr = lambda x, z, off=.0: onto(t, (x, -.6, z), (0, 1, 0), off)
    # deux ferrures en Y et une ceinture, rivetées
    for pts in ([(0, .345), (0, .15), (0, 0)], [(0, -.05), (-.10, -.18), (-.155, -.285)], [(0, -.05), (.10, -.18), (.155, -.285)], [(-.268, .03), (-.12, .015), (0, .01)], [(.268, .03), (.12, .015), (0, .01)]):
        p2 = geo.smooth_path(pts, 26)
        h = [fr(x, z, .0008) for x, z in p2]
        k.add(geo.strap('ferrure', [q[0] for q in h], .034, .0042, [q[1] for q in h]), ir)
        for i in (3, 9, 15):
            if np.hypot(*p2[i]) > .10:
                k.add(geo.rivet(h[i][0] + h[i][1] * .0036, h[i][1], .0062, k=7), br)
    o = outline(34, .925, -.004)
    k.add([geo.rivet(*fr(p[0], p[2]), .0058, k=6) for p in o if fr(p[0], p[2])], ir)
    # umbo : couronne, dôme fendu d'ouïes de fourneau
    c, n = fr(0, .005)
    M = geo.look(c + n * -.004, n, (1, 0, 0))
    k.add(geo.xf(geo.lathe('couronne', [(.092, 0), (.092, .006), (.087, .0095), (.074, .0095), (.071, .013)], 44, cap=(False, False)), M), br)
    k.add(geo.xf(geo.lathe('dome', [(.071, .008), (.069, .022), (.060, .037), (.046, .048), (.026, .055), (.008, .0575), (.0006, .058)], 40, cap=(False, False)), M), ir)
    for i in range(8):
        a = i / 8 * 2 * math.pi + .39
        q = [(math.cos(a) * r, math.sin(a) * r, z + .0015) for r, z in ((.066, .028), (.054, .042), (.038, .052), (.022, .0565))]
        k.add(geo.xf(geo.sweep('ailette', geo.smooth_path(q, 9), [.002, .0042, .005, .005, .005, .005, .0045, .004, .002], 8, (1.2, .7), up=(math.cos(a), math.sin(a), 1)), M), br)
        k.add(geo.xf(geo.rivet((math.cos(a + .39) * .082, math.sin(a + .39) * .082, .009), (0, 0, 1), .0055, k=9), M), ir)
    k.add(geo.xf(geo.lathe('bouton', [(.015, .054), (.015, .061), (.010, .066), (.0006, .068)], 18, cap=(False, False)), M), br)
    # revers : poignée pleine sous la paume (à l'origine, le long de Z), tenue par deux pattes de fer rivées aux traverses
    k.add(geo.sweep('poignee', geo.smooth_path([(0, 0, .056), (0, 0, .02), (0, 0, -.02), (0, 0, -.056)], 24), [.0135] * 3 + [.0152] * 18 + [.0135] * 3, 16), le, den=.9)
    for s in (1, -1):
        k.add(geo.sweep('patte', geo.smooth_path([(0, 0, s * .050), (0, -.004, s * .064), (0, -.030, s * .080), (0, -.066, s * .086), (0, -.074, s * .100), (0, -.074, s * .112)], 22), .0068, 10, (1.35, .8), up=(1, 0, 0)), ir)
        k.add(geo.sweep('bague', [(0, 0, s * .050), (0, 0, s * .053), (0, 0, s * .058), (0, 0, s * .061)], [.0140, .0168, .0168, .0140], 16), ir)
        k.add(geo.box('traverse', (0, -.080, s * .10), (.112, .008, .016), .003), wd, den=.7)
        for x in (-.082, .082):
            k.add(geo.rivet((x, -.0755, s * .10), (0, 1, 0), .0052, k=7), ir)
    # sangle d'avant-bras : même axe que SHIELD_FOREARM (src/player/poses.ts), cotes relevées sur le bras posé
    d, e = A((.9, 0, -.42)) / .9932, A((.42, 0, .9)) / .9932
    c = d * .172 + e * .035
    back = lambda p: A((p[0], dome(p[0], p[2]) + .0205, p[2]))
    feet = [back(c + e * t) for t in (-.098, -.080)], [back(c + e * t) for t in (.080, .098)]
    loop = [c + e * t + A((0, y, 0)) for t, y in ((-.068, -.052), (-.0635, -.005), (-.046, .044), (0, .0625), (.046, .044), (.0635, -.005), (.068, -.052))]
    P = A(geo.smooth_path([*feet[0], *loop, *feet[1]], 44))
    g = np.gradient(P, axis=0)
    N = np.cross(g, d)
    N /= np.linalg.norm(N, axis=1)[:, None]
    if N[22][1] < 0:
        N = -N
    k.add(geo.strap('sangle', list(P), .036, .0042, list(N)), le, den=.9)
    for q in (feet[0][0], feet[1][1]):
        k.add(geo.rivet(q + A((0, .004, 0)), (0, 1, 0), .0060, k=9), br)
    finish(k)
