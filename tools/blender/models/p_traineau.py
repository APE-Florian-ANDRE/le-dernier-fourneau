"""Le traîneau qui a redescendu la cloche : vide, deux patins usés, des cordes détendues, un éclat de bronze resté sur les planches. 2,1 m de long, avant vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import plank
from lib.sdf import Solid, decimate

A = np.array


def eclat():
    """Un morceau de la lèvre, long comme la main ouverte."""
    so = Solid((-.24, -.17, -.05), (.24, .17, .12), .0085)
    so.box((0, 0, .03), (.17, .085, .020), .010, .004)
    so.box((.10, .05, .04), (.09, .07, .022), .008, .004, rot=geo.R('Z', 35))
    for x, y, r in ((-.17, .09, .075), (.19, -.07, .085), (.02, .125, .06), (-.06, -.115, .055)):
        so.ell((x, y, .03), (r, r, .10), .004, op='sub')
    o = so.mesh('eclat')
    decimate(o, 420)
    geo.axisuv(o, (-.2, 0, 0), (.2, 0, 0), .25)
    return geo.xf(o, geo.M4(geo.R('Z', 24) @ geo.R('X', 9), (-.12, .18, .365)))


def build():
    k = Kit('p_traineau', 896, maxtri=5200)
    bo = mats.wood('chene', (.150, .096, .054), wear=1.0, soot=.2, mud=.5, edge=.006)
    fe = mats.iron('fer', (.140, .128, .118), rust=.5, wear=1.5, soot=.3, edge=.004)
    br = mats.bronze('bronze', (.46, .28, .115), patina=.3, wear=1.3, soot=.35, edge=.006)
    co = mats2.rope('corde', turns=46)
    for s in (-1, 1):
        pts = geo.smooth_path([(s * .46, -1.10, .46), (s * .46, -1.08, .26), (s * .46, -.86, .075), (s * .46, -.4, .05), (s * .46, .98, .05)], 16)
        k.add(geo.sweep('patin', pts, .045, 8, power=5), bo)
        k.add(geo.sweep('semelle', [(x, y - .012, z - .046) for x, y, z in pts], .017, 6), fe)
        for y in (-.62, 0, .66):
            k.add(plank((s * .46, y, .19), (.042, .055, .12), 2, seed=int(20 + y * 10 + s), bev=.008, wob=.003), bo)
        k.add(plank((s * .46, .02, .305), (.050, .92, .035), 1, seed=31 + s, bev=.010, wob=.005), bo)
    for i, y in enumerate(np.linspace(-.80, .84, 8)):
        k.add(plank((.012 * math.sin(i * 2.3), y, .352), (.60 + .02 * math.sin(i * 1.7), .094, .021), 0, seed=40 + i, bev=.007, wob=.006), bo)
    k.add(geo.sweep('barre', [(-.50, -1.10, .45), (.50, -1.10, .45)], .034, 8), bo)
    # cordes : une lovée sur les planches, une qui pend du bord, une au timon
    lo = [(.26 + math.cos(a) * (.155 + .012 * math.sin(a * 3.1)), -.38 + math.sin(a) * (.150 + .010 * math.cos(a * 2.3)), .388 + a * .0042) for a in np.linspace(0, 6.283 * 3.3, 74)]
    k.add(geo.sweep('glene', lo, .0135, 6), co)
    k.add(geo.sweep('pend', geo.smooth_path([(-.10, .52, .388), (-.38, .55, .392), (-.615, .56, .365), (-.650, .57, .20), (-.70, .60, .020), (-.86, .72, .016), (-.98, .62, .016)], 26), .0135, 6), co)
    k.add(geo.sweep('trait', geo.smooth_path([(-.30, -1.12, .47), (-.24, -1.30, .20), (-.10, -1.44, .018), (.16, -1.52, .016), (.34, -1.40, .016), (.32, -1.26, .10), (.28, -1.12, .47)], 30), .0135, 6), co)
    k.add(eclat(), br, den=1.4, sharp=35)
    finish(k, quality=76)
