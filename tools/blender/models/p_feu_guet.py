"""Le feu de guet, éteint : un rond de grosses pierres, des bûches noircies dressées les unes contre les autres, la cendre froide au milieu. 85 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.p_aieule import stone
from models.p_cairn import rock

A = np.array


def build():
    k = Kit('p_feu_guet', 1024, maxtri=5200)
    st = stone()
    ce = mats.wood('buche', (.032, .026, .022), wear=.15, soot=.9, edge=.004)
    bo = mats.wood('bout', (.150, .100, .062), wear=.5, soot=.55, mud=.2, edge=.004)
    ash = mats2.wax('cendre', (.17, .165, .16), soot=.7)
    rg = np.random.default_rng(31)
    n = 11
    for i in range(n):
        a = i / n * 2 * math.pi + rg.uniform(-.06, .06)
        q = rg.uniform(.85, 1.15, 3) * A([.150, .125, .105])
        k.add(geo.xf(rock(i + 2, q), geo.M4(geo.R('Z', math.degrees(a) + 90 + rg.uniform(-16, 16)) @ geo.R('X', rg.uniform(-10, 10)), (math.cos(a) * .52, math.sin(a) * .52, .070 + rg.uniform(-.015, .015)))), st)
    k.add(geo.lathe('cendre', [(.0005, .075), (.140, .068), (.300, .044), (.440, .012), (.470, -.010)], 28, wob=None), ash)
    # les bûches dressées, brûlées en haut ; deux ont roulé
    m = 6
    for i in range(m):
        a = i / m * 2 * math.pi + .3
        d = A([math.cos(a), math.sin(a), 0])
        foot, top = d * .30 + A([0, 0, .030]), d * -.050 + A([rg.uniform(-.03, .03), rg.uniform(-.03, .03), rg.uniform(.66, .84)])
        P = np.linspace(foot, top, 9) + np.stack([.008 * np.sin(np.linspace(0, 5, 9) + i), .008 * np.cos(np.linspace(0, 6, 9) + i), np.zeros(9)], 1)
        r = np.interp(np.linspace(0, 1, 9), [0, .55, 1], [.050, .043, .022]) * rg.uniform(.85, 1.1)
        k.add(geo.axisuv(geo.sweep('buche', P, r, 9), foot, top), ce if i % 3 else bo)
    for x, y, z, a, L in ((.17, -.22, .085, 24, .25), (-.24, .13, .080, 118, .22)):
        h = A([math.cos(math.radians(a)), math.sin(math.radians(a)), .05]) * L
        p, q = A([x, y, z]) - h, A([x, y, z]) + h
        k.add(geo.axisuv(geo.sweep('buche', np.linspace(p, q, 7), .040, 9), p, q), ce)
    finish(k, quality=78)
