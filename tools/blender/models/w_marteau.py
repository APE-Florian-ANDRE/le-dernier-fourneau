"""Masse de forge d'Oric : table carrée d'un côté, panne en coin de l'autre, ferrures le long du manche de frêne."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.body import NZ
from lib.sdf import Solid, decimate, push
from models.w_epee import wrap_grip

A = np.array
ZH = .715   # axe de la tête


def head():
    so = Solid((-.19, -.09, ZH - .11), (.19, .09, ZH + .11), .0022)
    so.box((.010, 0, ZH), (.056, .040, .050), .010, 0)
    so.cone((.055, 0, ZH), (.098, 0, ZH), .038, .040, .012)
    so.box((.122, 0, ZH), (.026, .058, .062), .010, .008)                 # table
    so.box((.1495, 0, ZH), (.004, .049, .053), .004, .004)
    for i in range(24):                                                     # panne étirée en coin
        q = i / 23
        so.box((-.050 - q * .105, 0, ZH - q * .008), (.007, .038 * (1 - q * .82) + .003, .048 + q * .012), .003, .008)
    for sz in (-1, 1):
        so.box((.010, 0, ZH + sz * .049), (.036, .036, .014), .008, .01)     # joues d'œil
    for sy in (-1, 1):                                                     # médaillon creux, langue de feu en relief
        so.cone((.008, sy * .058, ZH), (.008, sy * .070, ZH), .031, .031, .003, op='sub')
        L = [(0, -.022, .010), (0, -.012, .0125), (.002, 0, .0095), (-.003, .010, .006), (.002, .022, .0025)]
        for (x, z, r), (x1, z1, r1) in zip(L[:-1], L[1:]):
            so.cone((.008 + x, sy * .034, ZH + z), (.008 + x1, sy * .034, ZH + z1), r, r1, .003)
    ob = so.mesh('tete')
    push(ob, lambda P, N: .0006 * NZ(P, 16, 2) - .0010 * np.maximum(NZ(P + 3, 22, 1) - .45, 0) * (np.abs(P[:, 0]) > .09))
    return decimate(ob, 7600)


def build():
    k = Kit('w_marteau', 2048, maxtri=14500)
    fer = mats.iron('tete', (.150, .143, .138), rust=.26, wear=1.2, soot=.4, edge=.0035, rough=.42, pits=.5)
    fe2 = mats.iron('ferrure', (.14, .132, .125), rust=.34, wear=1.2, soot=.5, edge=.002, rough=.45)
    br = mats.bronze('laiton', (.45, .27, .11), patina=.4, soot=.5, edge=.0015)
    bo = mats.wood('frene', (.20, .115, .055), wear=.8, soot=.5, edge=.003, rough=.55)
    le = mats.leather('gaine', (.080, .037, .020), wear=.8, soot=.45, mud=0, crack=.6, edge=.0015, rough=.52, grain=.5)
    le2 = mats.leather('laniere', (.055, .028, .018), wear=.8, soot=.4, mud=0, edge=.0015)
    k.add(head(), fer, den=1.15, sharp=40, keep=True)
    z = np.linspace(-.268, .775, 70)
    r = .0165 + .0028 * np.cos((z - .1) * 8.5) + .0045 * np.clip((-.21 - z) / .05, 0, 1) + .0010 * NZ(np.stack([0 * z, 0 * z, z], 1).astype(np.float32), 22, 2)
    h = geo.sweep('manche', np.stack([.0025 * np.sin(z * 7), .002 * np.sin(z * 5 + 1), z], 1), r, 20)
    k.add(geo.axisuv(h, (0, 0, -.27), (0, 0, .8), .017), bo)
    # deux portions gainées : poing droit à l'origine, poing gauche à 0,34 m
    k.add(wrap_grip(-.115, .105, .0215, .0178, 13, rows=90, n=18), le)
    k.add(wrap_grip(.255, .435, .0212, .0176, 11, rows=76, n=18), le)
    for q in (-.118, .108, .252, .438):
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
        k.add(geo.sweep('virole', np.stack([np.cos(a) * .0232, np.sin(a) * .0192, 0 * a + q], 1), .0030, 8, up=(0, 0, 1), closed=True), br)
    # attelles de fer rivées sous la tête
    for sy in (-1, 1):
        P = [(0, sy * (.0185 + .022 * max(0, (v - .60) / .06) ** 2 * (v > .60)), v) for v in np.linspace(.47, .655, 16)]
        k.add(geo.strap('attelle', P, .024, .0042, (0, sy, 0)), fe2)
        for v in (.49, .535, .58):
            k.add(geo.rivet((0, sy * .0215, v), (0, sy, 0), .0062, k=10), br)
    for q in (.512, .558):
        a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        k.add(geo.sweep('collier', np.stack([np.cos(a) * .0196, np.sin(a) * .0232, 0 * a + q], 1), .0045, 8, (1, .6), up=(0, 0, 1), closed=True), fe2)
    # coin de fer au sommet, talon et anneau
    k.add(geo.box('coin', (0, 0, .780), (.0035, .013, .006), .001, 2), fe2)
    k.add(geo.lathe('talon', [(.0185, -.252), (.0245, -.256), (.0255, -.268), (.0235, -.283), (.0150, -.291), (.0004, -.293)], 28), fe2, den=.9)
    a = np.linspace(0, 2 * math.pi, 24, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([np.cos(a) * .0165, 0 * a, np.sin(a) * .0165 - .304], 1), .0034, 8, up=(0, 1, 0), closed=True), fe2)
    # dragonne nouée
    P = geo.smooth_path([(0, .0, -.319), (.010, .006, -.350), (-.004, .012, -.385), (.006, .010, -.420)], 18)
    k.add(geo.strap('dragonne', P, .010, .0025, (0, 1, 0)), le2)
    P = geo.smooth_path([(0, .0, -.319), (-.012, -.004, -.345), (-.018, .0, -.372), (-.012, .004, -.398)], 16)
    k.add(geo.strap('dragonne', P, .009, .0025, (0, 1, 0)), le2)
    finish(k)
