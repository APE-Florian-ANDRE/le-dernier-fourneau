"""Étal de marché : comptoir de planches, quatre montants, toile tendue qui ploie, miches, fromages et sacs. 2,5 m de large, façade vers -Y Blender."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import nails, plank
from lib.sdf import Solid, decimate, smooth
from models.p_miche import crust

A = np.array
W, D = 1.16, .52          # demi-largeur et demi-profondeur entre montants
HF, HB = 2.02, 2.48       # hauteur des montants, devant et derrière


def sail(x, y):
    """Hauteur de la toile : pente vers l'avant, creux entre les montants."""
    q = (y + D) / (2 * D)
    sag = .085 * (1 - (x / 1.3) ** 2) * (1 - (2 * q - 1) ** 2 * .7)
    return HF + (HB - HF) * q + .045 - sag + .010 * math.sin(x * 9 + y * 4)


def loaf(seed, L=.13, R=.070):
    so = Solid((-L - .03, -R - .03, -.02), (L + .03, R + .03, .13), .007)
    so.ell((0, 0, .042), (L, R, .054), 0)
    for i in (-1, 0, 1):
        so.cone((i * .055 - .025, -.035, .098), (i * .055 + .025, .035, .098), .010, .010, .004, op='sub')
    so.cut((0, 0, 0), (0, 0, -1), .006)
    o = so.mesh('miche')
    decimate(o, 260)
    n = len(o.data.vertices)
    geo.attr(o, 'fil', np.zeros(n))
    return o


def build():
    k = Kit('p_etal', 1024, maxtri=9000)
    bo = mats.wood('montant', (.165, .102, .058), wear=.7, soot=.25, mud=.6, edge=.006)
    pl = mats.wood('comptoir', (.205, .135, .080), wear=.8, soot=.2, mud=.1, edge=.005)
    fe = mats.iron('clou', (.125, .116, .108), rust=.6, wear=.8, soot=.3, edge=.004)
    to = mats.cloth('auvent', (.330, .070, .040), weave=120, soot=.18, mud=.1, var=.6)
    sa = mats.cloth('sac', (.300, .235, .150), weave=150, soot=.2, mud=.3, var=.6)
    co = mats2.rope('corde', (.25, .19, .11), turns=60)
    ci = mats2.wax('fromage', (.560, .385, .130), soot=.12)
    pa = crust()
    # montants, traverses, jambes de force
    for sx in (-1, 1):
        for y, h in ((-D, HF), (D, HB)):
            k.add(plank((sx * W, y, h / 2), (.038, .038, h / 2), 2, seed=int(sx * 3 + y * 9), bev=.008, wob=.006), bo)
        k.add(plank((sx * W, 0, .80), (.026, D + .06, .040), 1, seed=8 + sx, bev=.006), bo)
        k.add(plank((sx * W, 0, .18), (.022, D, .032), 1, seed=18 + sx, bev=.006), bo)
        sl = math.degrees(math.atan2(HB - HF, 2 * D))
        k.add(plank((sx * W, 0, (HF + HB) / 2), (.024, math.hypot(D, (HB - HF) / 2) + .08, .026), 1, geo.R('X', sl), seed=28 + sx, bev=.006), bo)
    for y, h, s in ((-D, HF - .02, 41), (D, HB - .02, 42)):
        k.add(plank((0, y, h), (W + .12, .026, .034), 0, seed=s, bev=.006, wob=.006), bo)
    for y in (-D, D):
        k.add(plank((0, y, .79), (W + .03, .022, .046), 0, seed=int(50 + y * 4), bev=.005), bo)
    # comptoir et façade
    for i in range(5):
        y = -.50 + i * .245
        k.add(plank((.01 * (i % 2), y, .868), (W + .12 + .015 * (i % 3), .117, .018), 0, seed=60 + i, wob=.005, cuts=5), pl)
        k.add(nails([(sx * W, y + d, .889) for sx in (-1, 1) for d in (-.06, .06)], (0, 0, 1), .009), fe)
    for i, z in enumerate((.30, .47, .64)):
        k.add(plank((0, -D - .044, z), (W + .06, .013, .079), 0, seed=70 + i, wob=.005, cuts=5), pl)
        k.add(nails([(sx * W, -D - .060, z + d) for sx in (-1, 1) for d in (-.035, .035)], (0, -1, 0), .009), fe)
    # toile et lambrequin dentelé
    xs, ys = np.linspace(-1.32, 1.32, 27), np.linspace(-D - .20, D + .10, 13)
    P = A([[(x, y, sail(x, y)) for x in xs] for y in ys])
    k.add(geo.outward(geo.grid('toile', P, thick=.010)), to, den=.9, keep=True)
    u = np.linspace(-1.32, 1.32, 67)
    rows = []
    for q in (0, .35, .7, 1):
        drop = .13 + .055 * np.abs(np.sin((u + 1.32) / 2.64 * math.pi * 11))
        rows.append(np.stack([u, np.full(67, -D - .205) - .012 * np.sin(u * 13) * q, A([sail(x, -D - .20) for x in u]) + .004 - drop * q], 1))
    k.add(geo.outward(geo.grid('lambrequin', A(rows), thick=.008)), to, den=.9, keep=True)
    # denrées
    for i, (x, y, z, a) in enumerate(((-.88, -.28, .888, 12), (-.62, -.31, .888, -14), (-.84, .02, .888, 80), (-.55, .00, .888, 25), (-.74, -.15, .985, 40), (-.33, -.22, .888, 95))):
        k.add(geo.xf(loaf(i), geo.M4(geo.R('Z', a), (x, y, z))), pa)
    for x, y, z, r, h in ((.18, -.22, .887, .125, .085), (.18, -.21, .973, .112, .075), (.47, -.28, .887, .105, .070), (.02, .12, .887, .130, .090)):
        k.add(geo.xf(geo.lathe('fromage', [(.0005, 0), (r * .94, 0), (r, h * .2), (r, h * .8), (r * .94, h), (.0005, h)], 20), geo.M4(p=(x, y, z))), ci)
    for i, (x, y, s) in enumerate(((.82, .06, 1.0), (.90, -.27, .72))):
        so = Solid((-.24, -.22, -.02), (.24, .22, .52), .016)
        so.ell((0, 0, .15), (.175, .155, .175), 0)
        so.cone((0, 0, .26), (.01, 0, .35), .085, .036, .06)
        so.cone((.01, 0, .36), (.02, .01, .43), .034, .075, .02)
        so.cut((0, 0, .012), (0, 0, -1), .01)
        o = so.mesh('sac')
        smooth(o, 1, .4)
        decimate(o, 520)
        M = geo.M4(geo.R('Z', 40 * i), (x, y, .874), s)
        k.add(geo.xf(o, M), sa, den=.8)
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        k.add(geo.xf(geo.sweep('lien', np.stack([.012 + np.cos(a) * .043, np.sin(a) * .043, .355 + 0 * a], 1), .009, 6, closed=True), M), co)
    finish(k)
