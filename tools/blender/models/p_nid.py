"""Le nid de la corneille : une souche cassée net à hauteur de poitrine, un nid de brindilles posé dans les échardes, de la neige au pied et au creux. 1,15 m."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array
TOP, R = .90, .150


def bark(P):
    """Fût irrégulier, racines qui s'écartent au pied, écorce en côtes."""
    t, z = np.arctan2(P[..., 1], P[..., 0]), P[..., 2]
    foot = np.exp(-np.clip(z, 0, None) / .10)
    k = 1 + .045 * np.sin(t * 3 + 1.2 + z * 1.4) + .022 * np.sin(t * 11 + z * 5) + .014 * np.sin(t * 17 - z * 9) + foot * (.38 + .30 * np.sin(t * 4 + .7))
    P[..., :2] *= k[..., None]
    P[..., 0] += .05 * z * z
    # la cassure monte d'un côté
    P[..., 2] += np.clip((z - .70) / .2, 0, 1) * (.05 * np.sin(t + .4) + .018 * np.sin(t * 5))
    return P


def build():
    k = Kit('p_nid', 512, maxtri=5200)
    ec = mats.wood('ecorce', (.092, .070, .052), wear=.55, soot=.35, mud=.35, rough=.86, edge=.006)
    co = mats.wood('coeur', (.235, .150, .085), wear=.7, soot=.15, edge=.003)
    br = mats.wood('brindille', (.120, .086, .056), wear=.5, soot=.25, rough=.85, edge=.002)
    mo = mats.cloth('mousse', (.115, .118, .062), weave=60, soot=.2, mud=.3, var=.8)
    ne = mats2.snow()
    k.add(geo.lathe('fut', [(.0005, -.05), (R + .02, -.05), (R + .015, .08), (R, .25), (R - .012, .50), (R - .018, .72), (R - .024, TOP), (.0005, TOP - .03)], 30, wob=bark), ec)
    # échardes du coeur, plus hautes du côté qui a tenu
    rnd = np.random.default_rng(7)
    for i in range(15):
        a = 2 * math.pi * i / 15 + rnd.uniform(-.15, .15)
        r, h = R - .040 + rnd.uniform(-.02, .012), .035 + .085 * max(0, math.sin(a + .4)) + rnd.uniform(0, .03)
        c = A([math.cos(a) * r + .040, math.sin(a) * r, TOP - .045])
        k.add(geo.sweep('echarde', [c, c + A([math.cos(a) * .006, math.sin(a) * .006, h * .6 + .03]), c + A([math.cos(a) * .016, math.sin(a) * .016, h + .05])], [.022, .014, .0015], 5, sq=(1, .5)), co)
    # moignon de branche
    k.add(geo.sweep('moignon', [(-.09, -.03, .54), (-.20, -.08, .61), (-.27, -.11, .69)], [.046, .036, .030], 9), ec)
    # le nid : une coupe pleine, et des brindilles qui tournent autour en se croisant
    cx, cz = .045, TOP + .045
    move = geo.M4(None, (cx, 0, cz))
    k.add(geo.xf(geo.lathe('coupe', [(.0005, -.035), (.12, -.030), (.205, .030), (.232, .088), (.205, .104), (.150, .062), (.080, .034), (.0005, .028)], 28, wob=lambda P: P * (1 + .05 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 7) + .03 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 13))[..., None]), move), mo)
    for i in range(62):
        a, q = rnd.uniform(0, 2 * math.pi), rnd.uniform(0, 1)
        z, r, L = -.022 + .128 * q, .150 + .098 * math.sqrt(q), rnd.uniform(.75, 1.5)
        n, tilt, out = 6, rnd.uniform(-.030, .030), rnd.uniform(.0, .055) if i % 4 == 0 else rnd.uniform(-.006, .014)
        p = []
        for j in range(n):
            u = j / (n - 1) - .5
            b, rr = a + u * L, r + rnd.uniform(-.006, .006) + out * abs(u) * 2
            p.append((cx + math.cos(b) * rr, math.sin(b) * rr, cz + z + tilt * u * 2 + rnd.uniform(-.004, .004)))
        w = rnd.uniform(.0042, .0078)
        k.add(geo.sweep('brindille', p, [w * .7, w, w, w * .9, w * .7, w * .3], 5), br)
    # neige : une calotte au pied, un reste sur le moignon
    k.add(geo.lathe('congere', [(.0005, .060), (.20, .058), (.30, .040), (.40, .014), (.46, -.02)], 28, wob=lambda P: P * A([1, 1, 1]) * (1 + .09 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 3 + 2))[..., None]), ne)
    k.add(geo.sweep('neige_moignon', [(-.13, -.045, .615), (-.21, -.083, .655), (-.275, -.112, .725)], [.012, .026, .010], 8, sq=(1, .6)), ne)
    finish(k, quality=80)
