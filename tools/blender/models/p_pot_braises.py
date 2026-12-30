"""Le pot de braises : marmite de fonte à trois pieds, ventrue, pleine de charbons vifs, l'anse relevée avec sa poignée de bois. 55 cm, anse dans le plan XZ."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import hoop
from lib.sdf import Solid, decimate, push

A = np.array


def build():
    k = Kit('p_pot_braises', 512, maxtri=4200)
    fo = mats.iron('fonte', (.090, .084, .080), rust=.40, wear=.9, soot=.85, edge=.004)
    fe = mats.iron('anse', (.120, .112, .105), rust=.50, wear=1.0, soot=.4, edge=.003)
    bo = mats.wood('poignee', (.150, .092, .050), wear=.7, soot=.45, edge=.004)
    em = mats2.ember('braise', 1.2)
    # le ventre, puis la lèvre retournée
    pr = [(.0008, .058), (.070, .062), (.135, .092), (.172, .150), (.176, .205), (.158, .255), (.150, .280), (.166, .298)]
    k.add(geo.lathe('ventre', [(r, z) for r, z in geo.smooth_path([(a, b, 0) for a, b in pr], 18)[:, :2]], 30, thick=.009, cap=(False, False)), fo)
    k.add(hoop(.177, .188, .014, .005, 30), fo)
    for i in range(3):
        a = i / 3 * 2 * math.pi + math.pi / 2
        d = A([math.cos(a), math.sin(a), 0])
        P = geo.smooth_path([d * .105 + A([0, 0, .092]), d * .132 + A([0, 0, .050]), d * .150 + A([0, 0, .004])], 7)
        k.add(geo.sweep('pied', P, np.interp(np.linspace(0, 1, 7), [0, .6, 1], [.024, .015, .018]), 7), fo)
    # les charbons, bombés jusqu'au bord
    so = Solid((-.17, -.17, .20), (.17, .17, .345), .0075)
    rg = np.random.default_rng(23)
    so.ell((0, 0, .248), (.146, .146, .030), 0)
    for i in range(34):
        r, a = .122 * math.sqrt(rg.random()), rg.uniform(0, 6.28)
        s = rg.uniform(.016, .028)
        so.box((math.cos(a) * r, math.sin(a) * r, .272 + .024 * (1 - (r / .13) ** 2) + rg.uniform(-.006, .008)), A([1, .8, .7]) * s, .005, .002, rot=geo.R('Z', rg.uniform(0, 180)) @ geo.R('X', rg.uniform(-40, 40)))
    ob = so.mesh('braises')
    push(ob, lambda P, N: .0025 * NZ(P, 45, 2))
    decimate(ob, 1500)
    k.add(ob, em, den=1.2, keep=True, sharp=30)
    # l'anse, ses deux oreilles, la poignée
    b = np.linspace(0, math.pi, 20)
    k.add(geo.sweep('anse', np.stack([np.cos(b) * .178, np.zeros(20), .272 + np.sin(b) * .262], 1), .0068, 7), fe)
    for s in (-1, 1):
        k.add(geo.box('oreille', (s * .170, 0, .268), (.012, .018, .024), .004, 1), fo)
    p, q = A([-.055, 0, .533]), A([.055, 0, .533])
    k.add(geo.axisuv(geo.sweep('poignee', np.linspace(p, q, 5), [.014, .017, .018, .017, .014], 9), p, q), bo)
    finish(k, quality=80)
