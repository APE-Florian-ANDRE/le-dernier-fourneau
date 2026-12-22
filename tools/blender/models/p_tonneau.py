"""Tonneau de chêne : douelles inégales, quatre cercles de fer rivés, bonde et givre de sel au pied. 1 m."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import hoop, plank

A = np.array


def rad(z):
    return .305 + .085 * (1 - ((z - .5) / .5) ** 2)


def build():
    k = Kit('p_tonneau', 1024, maxtri=5200)
    bo = mats.wood('douelle', (.165, .098, .052), wear=.6, soot=.45, mud=.6, edge=.005)
    fd = mats.wood('fond', (.150, .092, .052), wear=.4, soot=.55, edge=.004)
    fe = mats.iron('cercle', (.125, .116, .108), rust=.68, wear=.9, soot=.4, edge=.004)
    rg = np.random.default_rng(3)
    N = 20
    ed = np.cumsum(rg.uniform(.8, 1.25, N))
    ed = np.concatenate([[0], ed]) / ed[-1] * 2 * math.pi
    zz = np.linspace(0, 1, 11)
    for i in range(N):
        a0, a1 = ed[i] + .006, ed[i + 1] - .006
        t = np.linspace(a0, a1, 4)
        dz0, dz1, dr = rg.uniform(0, .010), rg.uniform(0, .014), rg.normal(0, .0022)
        P = []
        for z in zz:
            q = dz0 + (1 - dz0 - dz1) * z
            r = rad(q) + dr
            e = A([-.004, 0, 0, -.004])
            out = np.stack([np.cos(t) * (r + e), np.sin(t) * (r + e), 0 * t + q], 1)
            inn = np.stack([np.cos(t[::-1][[0, 3]]) * (r - .024), np.sin(t[::-1][[0, 3]]) * (r - .024), [q, q]], 1)
            P.append(np.concatenate([out, inn]))
        ob = geo.outward(geo.grid('douelle', A(P), True, cap=(True, True)))
        geo.axisuv(ob, (0, 0, 0), (0, 0, 1), .37)
        u = np.empty(len(ob.data.loops) * 2, np.float32)
        ob.data.uv_layers['duv'].data.foreach_get('uv', u)
        k.add(geo._setuv(ob, u.reshape(-1, 2) + A([i * .31, i * .77])), bo)
    for z, sl in ((.075, .33), (.245, .17), (.755, -.17), (.925, -.33)):
        r = rad(z) + .0015
        k.add(hoop(r, z, .046, .0045, 40, slope=sl), fe)
        for s in (0, .05):
            t = 1.1 + z * 3 + s
            k.add(geo.rivet((math.cos(t) * (r + .004), math.sin(t) * (r + .004), z), (math.cos(t), math.sin(t), 0), .0095, k=7), fe)
    for z in (.045, .952):
        n = 6
        for i in range(n):
            x = (i - (n - 1) / 2) * .098
            L = math.sqrt(max(.296 ** 2 - x ** 2, .02 ** 2))
            k.add(plank((x, 0, z), (.0475, L, .010), 1, seed=i + int(z * 9), bev=.003, wob=.002, cuts=3), fd)
    k.add(geo.xf(geo.lathe('bonde', [(.030, 0), (.028, .016), (.022, .020), (.0005, .021)], 14), geo.look((0, -rad(.5) - .001, .5), (0, -1, 0))), fd)
    finish(k)
