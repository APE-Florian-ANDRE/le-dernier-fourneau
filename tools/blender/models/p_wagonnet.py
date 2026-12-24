"""Le wagonnet du père de Tobin : caisse de planches cerclée de fer, quatre roues à rebord sur un bout de rail, couverture pliée et lampe éteinte. 0,95 m."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import folds
from lib.bois import nails, plank
from lib.sdf import Solid, decimate

A = np.array


def build():
    k = Kit('p_wagonnet', 1024, maxtri=7600)
    bo = mats.wood('caisse', (.185, .120, .070), wear=.9, soot=.25, mud=.2, edge=.006)
    tr = mats.wood('traverse', (.115, .078, .050), wear=.5, soot=.5, mud=.7, edge=.006)
    fe = mats.iron('ferrure', (.125, .116, .108), rust=.45, wear=1.4, soot=.35, edge=.005)
    ra = mats.iron('rail', (.140, .128, .118), rust=.70, wear=1.6, soot=.3, edge=.005)
    la = mats.cloth('couverture', (.090, .120, .185), weave=150, soot=.12, mud=.1, var=.5, stripe=None)
    br = mats.bronze('lampe', (.42, .27, .12), patina=.3, soot=.4, edge=.003)
    for y in (-.62, 0, .62):
        k.add(plank((0, y, .035), (.46, .075, .035), 0, seed=int(y * 9) + 4, bev=.008, wob=.008), tr)
    for s in (-1, 1):
        k.add(geo.box('patin', (s * .30, 0, .080), (.040, .84, .008), .002, 1), ra)
        k.add(geo.box('ame', (s * .30, 0, .105), (.010, .84, .022), .002, 1), ra)
        k.add(geo.box('champignon', (s * .30, 0, .135), (.021, .84, .012), .004, 2), ra)
        for y in (-.30, .30):            # roue : bandage, rebord intérieur, moyeu
            w = geo.lathe('roue', [(.0005, -.028), (.030, -.028), (.034, -.012), (.100, -.010), (.106, -.026), (.122, -.026), (.122, .018), (.142, .022), (.142, .032), (.100, .032), (.096, .010), (.034, .012), (.0005, .014)], 24)
            k.add(geo.xf(w, geo.M4(geo.R('Y', -90 * s), (s * .305, y, .268))), fe)
    for y in (-.30, .30):
        k.add(geo.sweep('essieu', [(-.35, y, .268), (0, y, .268), (.35, y, .268)], .022, 8), fe)
        k.add(plank((0, y, .325), (.30, .045, .040), 0, seed=int(y * 20) + 9, bev=.007), bo)
    # caisse évasée : fond, flancs, bouts
    sl = 9
    for i in range(4):
        k.add(plank(((i - 1.5) * .142, 0, .380), (.068, .50, .015), 1, seed=20 + i, wob=.004), bo)
    for j in range(4):
        z = .455 + j * .128
        off = (z - .38) * math.tan(math.radians(sl))
        for s in (-1, 1):
            k.add(plank((s * (.300 + off), 0, z), (.016, .53 + off, .061), 1, geo.R('Y', s * sl), seed=30 + j * 2 + s, wob=.004), bo)
            k.add(plank((0, s * (.515 + off), z), (.300 + off, .016, .061), 0, geo.R('X', -s * sl), seed=50 + j * 2 + s, wob=.004), bo)
    for s in (-1, 1):
        for y in (-.36, .36):
            P = [(s * (.322 + (z - .38) * .158), y, z) for z in (.37, .60, .91)]
            k.add(geo.strap('bande', geo.smooth_path(P, 6), .045, .006, (0, 1, 0)), fe)
            k.add(nails([(s * (.329 + (z - .38) * .158), y, z) for z in (.45, .58, .71, .84)], (s, 0, .15), .010), fe)
    e = .083
    k.add(geo.sweep('lisse', [(-.300 - e, -.515 - e, .918), (.300 + e, -.515 - e, .918), (.300 + e, .515 + e, .918), (-.300 - e, .515 + e, .918)], .017, 7, closed=True), fe)
    k.add(geo.sweep('poignee', geo.smooth_path([(-.20, -.615, .80), (-.20, -.72, .84), (0, -.735, .84), (.20, -.72, .84), (.20, -.615, .80)], 15), .014, 7), fe)
    # couverture pliée sur un fond de paille, lampe de mineur posée dessus
    so = Solid((-.36, -.42, .58), (.36, .50, .88), .018)
    for i, z in enumerate((.655, .712, .768)):
        so.box((.01 * i, .10, z), (.245 - .008 * i, .270 - .01 * i, .024), .022, .004)
    o = so.mesh('couverture')
    folds(o, .010, 5.0, (1.0, 1.0, .5), 3)
    decimate(o, 900)
    k.add(o, la, den=.9)
    k.add(plank((0, 0, .615), (.30, .50, .010), 1, seed=70), bo)
    M = geo.M4(geo.R('Z', 20), (.05, -.30, .625))
    k.add(geo.xf(geo.lathe('lampe', [(.0005, 0), (.052, 0), (.056, .010), (.054, .060), (.040, .072), (.036, .078), (.036, .150), (.046, .158), (.040, .175), (.014, .195), (.0005, .200)], 16), M), br)
    t = np.linspace(0, math.pi, 11)
    k.add(geo.xf(geo.sweep('anse', np.stack([np.cos(t) * .046, 0 * t, .165 + np.sin(t) * .085], 1), .0040, 5), M), fe)
    finish(k, quality=78)
