"""Coffre ferré du père Anselin : couvercle bombé, pentures à volutes, serrure en gueule de four. 1,1 m, façade vers -Y Blender."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import plank, band, grain

A = np.array
W, D, HB = .53, .31, .46


def lid(y):
    """Hauteur du couvercle bombé."""
    return HB + .035 + .185 * math.sqrt(max(0, 1 - (y / (D + .012)) ** 2)) ** .9


def build():
    k = Kit('p_coffre', 1024, maxtri=7800)
    bo = mats.wood('chene', (.135, .074, .038), wear=.7, soot=.45, mud=.35, edge=.005)
    fe = mats.iron('ferrure', (.135, .125, .117), rust=.42, wear=1.2, soot=.45, edge=.0035)
    br = mats.bronze('laiton', (.44, .27, .11), patina=.45, soot=.45, edge=.003)
    n = 4
    for s in (-1, 1):
        for i in range(n):
            z = .045 + (i + .5) * (HB - .045) / n
            k.add(plank((0, s * (D - .014), z), (W - .004, .014, (HB - .045) / n / 2 - .0015), 0, seed=i + 5 * s, cuts=7, wob=.0025), bo)
            k.add(plank((s * (W - .014), 0, z), (.013, D - .029, (HB - .045) / n / 2 - .0015), 1, seed=i + 11 * s, cuts=4, wob=.0025), bo)
    k.add(plank((0, 0, .055), (W - .03, D - .03, .012), 0, seed=40), bo)
    for sx in (-1, 1):   # pieds patins
        k.add(plank((sx * (W - .085), 0, .022), (.045, D + .012, .022), 1, seed=20 + sx, bev=.008), bo)
    # couvercle : lames cintrées et joues
    y = np.linspace(-D - .010, D + .010, 9)
    for i in range(8):
        a, b = (y[i], lid(y[i]) if i else HB + .035), (y[i + 1], lid(y[i + 1]) if i < 7 else HB + .035)
        c, d = A([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), A([b[0] - a[0], b[1] - a[1]])
        an = math.degrees(math.atan2(d[1], d[0]))
        nr = A([-d[1], d[0]]) / np.linalg.norm(d)
        c = c - nr * .010
        k.add(plank((0, c[0], c[1]), (W + .010, np.linalg.norm(d) / 2 - .0015, .012), 0, geo.R('X', an), seed=50 + i, cuts=7, wob=.002), bo)
    for sx in (-1, 1):
        yy = np.linspace(-D, D, 15)
        L = [(q * .955, HB + .008 + (lid(q) - HB - .008) * .90) for q in yy] + [(D * .955, HB + .008), (-D * .955, HB + .008)]
        o = geo.xf(geo.plate('joue', L, .022, .002, 1), geo.M4(geo.R('Z', 90), (sx * (W - .010), 0, 0)))
        k.add(grain(o, 1, 9 + sx), bo)
    # bandes : trois pentures qui montent en façade, couvrent le couvercle et redescendent
    for x, w in ((-.385, .050), (.385, .050), (0, .062)):
        yy = np.linspace(-D - .008, D + .008, 17)
        P = [(x, -D - .016, HB + .010)] + [(x, q * 1.012, lid(q) + .0045) for q in yy] + [(x, D + .016, HB + .010)]
        nn = [(0, -1, .1)] + [(0, q / (D + .02), .9 * math.sqrt(max(.05, 1 - (q / (D + .02)) ** 2))) for q in yy] + [(0, 1, .1)]
        k.add(geo.strap('penture', P, w, .0055, nn), fe)
        for i in (2, 5, 9, 13, 16):
            for sx in ((-1, 1) if w > .055 else (0,)):
                q = A(P[i]) + unitv(nn[i]) * .0045 + A([sx * w * .30, 0, 0])
                k.add(geo.rivet(q, nn[i], .0105, k=7), br if w > .055 else fe)
        for s in (-1, 1):
            k.add(band([(x, s * (D + .0025), .06), (x, s * (D + .0025), .20), (x, s * (D + .0025), HB - .006)], w * .92, .0050, (0, s, 0)), fe)
            k.add([geo.rivet((x, s * (D + .0055), z), (0, s, 0), .0105, k=7) for z in (.09, .20, .31, .42)], fe)
    # cornières et ceinture haute
    for sx in (-1, 1):
        for sy in (-1, 1):
            for ax in (0, 1):
                c = (sx * (W - .024), sy * (D + .002), HB / 2 + .022) if ax == 0 else (sx * (W + .001), sy * (D - .024), HB / 2 + .022)
                h = (.027, .0032, HB / 2 - .024) if ax == 0 else (.0032, .027, HB / 2 - .024)
                k.add(geo.box('corniere', c, h, .0012, 1), fe)
        # poignées latérales tombantes
        for sy in (-1, 1):
            k.add(geo.xf(geo.lathe('platine', [(.030, 0), (.030, .004), (.018, .007), (.012, .016), (.0006, .017)], 12, cap=(False, False)), geo.look((sx * (W + .001), sy * .085, .300), (sx, 0, 0))), fe)
        p = geo.smooth_path([(sx * (W + .012), -.085, .300), (sx * (W + .024), -.082, .245), (sx * (W + .028), -.045, .222), (sx * (W + .028), .045, .222), (sx * (W + .024), .082, .245), (sx * (W + .012), .085, .300)], 20)
        k.add(geo.sweep('poignee', p, .0095 + .0035 * np.sin(np.linspace(0, math.pi, 20)), 8), fe)
        k.add(geo.box('cadre', (sx * (W + .004), 0, HB + .018), (.0042, D + .012, .015), .0015, 1), fe)
    for sy in (-1, 1):
        k.add(geo.box('cadre', (0, sy * (D + .012), HB + .018), (W + .008, .0042, .015), .0015, 1), fe)
    # volutes de penture
    for sx in (-1, 1):
        for s2 in (-1, 1):
            t = np.linspace(0, 1, 18)
            an = 1.2 + t * 4.4
            r = .050 * (1 - t * .72)
            p = np.stack([sx * .385 + s2 * (.025 + .050 - np.cos(an - 1.2) * r), 0 * t - D - .0035, .200 + np.sin(an - 1.2) * r * 1.1], 1)
            k.add(geo.strap('volute', p, .013 * 1.0, .0048, (0, -1, 0)), fe)
    # serrure : gueule de four à trois barreaux, moraillon
    L = [(-.075, .285), (.075, .285), (.082, .400), (.060, .442), (-.060, .442), (-.082, .400)]
    k.add(geo.xf(geo.plate('platine', L, .008, .002, 2, holes=[[(-.034, .318), (.034, .318), (.034, .356), (.020, .378), (0, .385), (-.020, .378), (-.034, .356)]]), geo.M4(p=(0, -D - .011, 0))), br)
    k.add(geo.box('fond', (0, -D - .0065, .350), (.050, .002, .042), .0005, 1), fe)
    for x in (-.017, 0, .017):
        k.add(geo.sweep('barreau', [(x, -D - .013, .318), (x, -D - .0145, .350), (x, -D - .013, .380)], .0040, 6), fe)
    k.add([geo.rivet((x, -D - .015, z), (0, -1, 0), .0085, k=8) for x, z in ((-.062, .300), (.062, .300), (-.066, .398), (.066, .398))], fe)
    k.add(band([(0, -D - .020, HB + .052), (0, -D - .024, HB + .02), (0, -D - .021, HB - .010), (0, -D - .020, HB - .038)], .040, .0065, (0, -1, 0), 10), br)
    k.add(geo.xf(geo.sweep('anneau', [(math.cos(a) * .017, 0, math.sin(a) * .017) for a in np.linspace(0, 6.283, 14, endpoint=False)], .0040, 6, up=(0, 1, 0), closed=True), geo.M4(p=(0, -D - .030, HB - .045))), fe)
    finish(k)


def unitv(v):
    v = A(v, float)
    return v / np.linalg.norm(v)
