"""Trappe de sape : cadre de chêne ferré au ras du sol, vantail de fonte à charnière côté +Y. 1,70 m de côté.
Dessous : la face que l'on voit trappe levée, membrures en croix, marque à la chaux, boulon de frappe. Dessus : tôle à larmes, anneau.
Clip « Rabat » (0,6 s) : levée à 104 degrés, elle tombe, rebondit, se tait. Au repos du modèle, elle est fermée."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import nails, plank
from lib.clips import write_all
from lib.rig import Skel
from lib.solve import about, rx

A = np.array
HALF, IN = .85, .70                  # cadre : dehors, dedans
PIV = A([0, .745, .118])              # axe de la charnière
UP = 104.0


def build():
    S = Skel()
    S.H = 1.0
    S.add('cadre', None, (0, 0, 0), (0, 0, .4), .4)
    S.add('vantail', 'cadre', PIV, PIV - A([0, 1.3, 0]), .3)
    k = Kit('p_trappe', 512, S, maxtri=4000)
    bo = mats.wood('chene', (.135, .082, .045), wear=.8, soot=.45, mud=.6, edge=.008)
    fo = mats.iron('fonte', (.120, .112, .106), rust=.50, wear=1.4, soot=.35, edge=.006)
    fe = mats.iron('ferrure', (.150, .138, .128), rust=.36, wear=1.6, soot=.3, edge=.005)
    ch = mats2.linen('chaux', (.62, .60, .54), soot=.25, blood=0, mud=.25)
    f, v = 'cadre', 'vantail'
    # cadre : quatre madriers à mi-bois, équerres et tire-fonds
    m = (HALF + IN) / 2
    for s in (-1, 1):
        k.add(plank((0, s * m, .043), (HALF, .075, .043), 0, seed=3 + s, bev=.012, wob=.006, cuts=3), bo, f)
        k.add(plank((s * m, 0, .040), (.075, IN, .040), 1, seed=9 + s, bev=.012, wob=.006, cuts=3), bo, f)
        for t in (-1, 1):
            k.add(geo.box('equerre', (s * .755, t * .775, .088), (.095, .030, .007), 0, 1), fe, f, den=.7)
            k.add(geo.box('equerre', (s * .775, t * .690, .088), (.030, .060, .007), 0, 1), fe, f, den=.7)
            k.add(nails([(s * .70, t * .775, .094), (s * .775, t * .66, .094)], (0, 0, 1), .015, 4), fe, f, den=.6)
    # feuillure de fer où le vantail vient battre
    for s in (-1, 1):
        k.add(geo.box('feuillure', (s * (IN - .012), 0, .060), (.014, IN - .02, .024), 0, 1), fe, f, den=.5)
    # vantail : plaque de fonte, bord relevé, larmes en quinconce
    z = PIV[2]
    k.add(geo.box('plaque', (0, -.015, z), (.735, .725, .017), .006, 1), fo, v, den=1.25)
    for s in (-1, 1):
        k.add(geo.box('bord', (s * .715, -.015, z + .020), (.022, .725, .012), .005, 1), fo, v)
        k.add(geo.box('bord', (0, -.015 + s * .703, z + .020), (.700, .022, .012), .005, 1), fo, v)
    for i in range(6):
        for j in range(6):
            if (i + j) % 2 and not (i in (2, 3) and j == 0):
                a = 35 if j % 2 else -35
                k.add(geo.box('larme', (-.55 + i * .22, -.56 + j * .22, z + .020), (.058, .013, .006), 0, 1, rot=geo.R('Z', a)), fo, v, den=.6)
    # anneau de levage couché dans son logement, près du bord libre
    P = [(math.cos(t) * .085, -.60 + math.sin(t) * .085, z + .034) for t in np.linspace(0, 2 * math.pi, 12, endpoint=False)]
    k.add(geo.sweep('anneau', P, .015, 5, up=(0, 0, 1), closed=True), fe, v)
    k.add(geo.box('piton', (0, -.515, z + .030), (.030, .022, .024), .006, 1), fe, v)
    # dessous : traverses, écharpe en croix, boulon de frappe
    b = z - .017
    for y in (-.56, .52):
        k.add(geo.box('membrure', (0, y, b - .020), (.640, .034, .022), .006, 1), fe, v)
        k.add(nails([(x, y, b - .042) for x in (-.56, 0, .56)], (0, 0, -1), .020, 5), fe, v, den=.7)
    for s in (-1, 1):
        k.add(geo.box('echarpe', (0, -.02, b - .012), (.720, .028, .013), .005, 1, rot=geo.R('Z', s * 39)), fe, v)
    k.add(geo.xf(geo.lathe('boulon', [(.125, 0), (.125, .020), (.100, .038), (.060, .050), (.002, .054)], 18, cap=(False, False)), geo.look((0, -.02, b - .012), (0, 0, -1))), fe, v, den=1.3)
    # marque à la chaux : un cercle, là où l'on frappe
    ring = [(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
    r, w = .262, .034
    rows = [[(x * q, -.02 + y * q, b - d) for x, y in ring] for q, d in ((r - w, .001), (r - w * .8, .0285), (r + w * .8, .0285), (r + w, .001))]
    k.add(geo.outward(geo.grid('marque', A(rows), True)), ch, v, den=.9)
    # charnière : trois charnons, axe, pentures
    for x, bone in ((-.46, v), (0, f), (.46, v)):
        k.add(geo.xf(geo.lathe('charnon', [(.034, -.10), (.040, -.092), (.040, .092), (.034, .10)], 8), geo.look((x, PIV[1], PIV[2]), (1, 0, 0))), fe, bone)
    k.add(geo.sweep('axe', [(-.60, PIV[1], PIV[2]), (.60, PIV[1], PIV[2])], .019, 8), fe, f)
    for x in (-.46, .46):
        k.add(geo.box('penture', (x, .50, z + .024), (.045, .22, .009), .004, 1, taper=(.8, 1)), fe, v)
        k.add(nails([(x, y, z + .032) for y in (.36, .60)], (0, 0, 1), .018, 5), fe, v, den=.7)
    k.add(geo.box('selle', (0, .79, .092), (.13, .035, .030), .006, 1), fe, f)

    def rabat(t):
        # Elle penche, prend sa vitesse, claque à 0,34 s ; deux rebonds courts.
        hit = .34
        if t < hit:
            a = UP * (1 - (t / hit) ** 2.4)
        else:
            u = t - hit
            a = 5.5 * abs(math.sin(min(u, .15) / .15 * math.pi)) if u < .15 else 1.6 * abs(math.sin(min(u - .15, .09) / .09 * math.pi))
        return {'vantail': about(PIV, rx((-a, 0, 0)))}
    finish(k, lambda arm: write_all(arm, S, {'Rabat': (.6, rabat, False)}), quality=60)
