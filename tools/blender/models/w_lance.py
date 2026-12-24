"""Lance de haleur d'Ilse : hampe de frêne à deux prises gainées, large fer en feuille, croc de rappel, chaîne enroulée sous la douille."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3
from lib.bake import Kit, finish
from lib.body import NZ
from models.w_dague import leaf
from models.w_epee import wrap_grip

A = np.array
BAS, HAUT = -.430, 1.330   # talon et pointe ; le poing droit est à l'origine, le gauche vers 0,44 m


def build():
    k = Kit('w_lance', 2048, maxtri=14500)
    st = mats3.blade('fer', (.37, .378, .388), stain=.25, rust=.14)
    ir = mats.iron('douille', (.150, .143, .138), rust=.30, wear=1.2, soot=.4, edge=.0018, rough=.43)
    ch = mats.iron('chaine', (.185, .175, .165), rust=.34, wear=1.5, soot=.3, edge=.0012, rough=.40)
    br = mats.bronze('laiton', (.45, .27, .11), patina=.4, soot=.45, edge=.0015)
    bo = mats.wood('hampe', (.185, .108, .054), wear=.85, soot=.45, edge=.003, rough=.55)
    le = mats.leather('gaine', (.060, .036, .026), wear=.85, soot=.4, mud=0, crack=.6, edge=.0014, rough=.52, grain=.5)
    li = mats2.rope('ligature', (.25, .185, .11), turns=190)
    z = np.linspace(-.40, .965, 96)
    r = .0148 + .0007 * np.cos(z * 9) - .0016 * np.clip((z - .55) / .4, 0, 1) + .0007 * NZ(np.stack([0 * z, 0 * z, z], 1).astype(np.float32), 24, 2)
    h = geo.sweep('hampe', np.stack([.0025 * np.sin(z * 4.2), .002 * np.sin(z * 5.1 + 1), z], 1), r, 18)
    k.add(geo.axisuv(h, (0, 0, -.40), (0, 0, .97), .0145), bo)
    for a, b, n in ((-.105, .105, 14), (.330, .560, 15)):
        k.add(wrap_grip(a, b, .0186, .0164, n, cord=.0018, rows=96, n=18), le)
        for q in (a - .004, b + .004):
            t = np.linspace(0, 10 * math.pi, 84)
            k.add(geo.sweep('ligature', np.stack([np.cos(t) * .0176, np.sin(t) * .0168, q - .007 + .014 * t / t[-1]], 1), .0021, 6, up=(0, 0, 1)), li)
    # talon ferré, anneau où se prend la chaîne
    k.add(geo.lathe('talon', [(.0165, -.352), (.0205, -.357), (.0212, -.378), (.0190, -.398), (.0125, -.418), (.0004, BAS)], 24), ir)
    a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([np.cos(a) * .0205 + .036, 0 * a, np.sin(a) * .0205 - .374], 1), .0038, 8, up=(0, 1, 0), closed=True), ir)
    # chaîne serrée en hélice sous la douille : la réserve que l'on jette
    t = np.linspace(0, 5.2 * 2 * math.pi, 260)
    P = np.stack([np.cos(t) * .0232, np.sin(t) * .0226, .690 + .165 * t / t[-1]], 1)
    c, _ = geo.chain([tuple(p) for p in P[::4]], .030, .0205, .0033, 9, 5)
    k.add(c, ch, it=0)
    for q in (.676, .868):
        k.add(geo.lathe('frette', [(.0150, q - .010), (.0212, q - .007), (.0222, q), (.0212, q + .007), (.0150, q + .010)], 24), br)
    # brin libre au bout de la réserve : court, pour ne jamais battre devant le regard
    c, _ = geo.chain([(.022, 0, .690), (.034, .006, .655), (.031, .010, .605), (.036, .008, .560)], .030, .0205, .0033, 9, 5)
    k.add(c, ch, it=0)
    # douille à deux ailettes rivées
    k.add(geo.lathe('douille', [(.0168, .890), (.0190, .894), (.0184, .906), (.0172, .945), (.0146, .990), (.0122, 1.022), (.0132, 1.030), (.0106, 1.040)], 26), ir)
    for sy in (-1, 1):
        for v in (.915, .955):
            k.add(geo.rivet((0, sy * .0174, v), (0, sy, 0), .0044, k=9), br)
    # fer : feuille large à forte arête, épaules franches
    w = lambda q: .0375 * (math.sin(min(q / .30, 1) * math.pi / 2) ** .7) * (1 - max(0, (q - .26) / .74) ** 1.35) + .0045 * (1 - q)
    k.add(leaf(1.030, HAUT, w, lambda q: .0074 * (1 - .62 * q), 100, nick=.0010, seed=21), st, den=1.45, sharp=20)
    # croc de rappel d'un côté, contre-pointe de l'autre
    P = geo.smooth_path([(-.010, 0, .985), (-.034, 0, .990), (-.060, 0, .972), (-.070, 0, .938), (-.058, 0, .908)], 24)
    k.add(geo.sweep('croc', P, np.interp(np.linspace(0, 1, 24), [0, .3, .75, 1], [.0088, .0078, .0054, .0008]), 11, (1, .72), up=(0, 1, 0)), ir, den=1.2)
    P = geo.smooth_path([(.010, 0, .985), (.026, 0, .992), (.041, 0, 1.008)], 12)
    k.add(geo.sweep('contrepointe', P, np.interp(np.linspace(0, 1, 12), [0, .5, 1], [.0082, .0062, .0008]), 10, (1, .72), up=(0, 1, 0)), ir)
    finish(k)
