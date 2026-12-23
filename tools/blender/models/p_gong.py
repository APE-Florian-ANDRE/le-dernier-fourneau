"""Gong de la Fosse : portique de chêne ferré, disque de bronze martelé, marteau pendulaire tiré par une corde. 2,60 m, face vers -Y.
Clip « Frappe » (3 s) : le marteau recule, touche à 0,45 s, le disque encaisse et s'apaise."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import band, plank
from lib.clips import write_all
from lib.rig import Skel
from lib.sdf import push
from lib.solve import about, rx

A = np.array
HANG, C, R = 2.26, 1.36, .66          # point d'accroche, centre et rayon du disque
PM = A([0, .30, 2.40])                # axe du marteau
HIT = .45


def build():
    S = Skel()
    S.H = 1.0
    S.add('socle', None, (0, 0, 0), (0, 0, .5), .5)
    S.add('disque', 'socle', (0, 0, HANG), (0, 0, C), .3)
    S.add('marteau', 'socle', PM, PM - A([0, 0, 1.0]), .3)
    k = Kit('p_gong', 1024, S, maxtri=8200)
    bo = mats.wood('chene', (.140, .084, .045), wear=.8, soot=.5, mud=.25, edge=.006)
    fe = mats.iron('fer', (.125, .116, .108), rust=.48, wear=1.1, soot=.5, edge=.004)
    br = mats.bronze('bronze', (.50, .29, .115), patina=.34, wear=1.1, soot=.45, edge=.006)
    co = mats2.rope('corde', turns=60)
    cu = mats.leather('cuir', (.095, .050, .028), wear=.8, soot=.4, mud=0, edge=.004)
    f = 'socle'
    # portique
    for s in (-1, 1):
        x = s * .92
        k.add(plank((x, .02, 1.22), (.065, .070, 1.22), 2, seed=3 + s, bev=.012, wob=.006, cuts=7), bo, f)
        k.add(plank((x, .02, .055), (.080, .50, .055), 1, seed=8 + s, bev=.012, wob=.005), bo, f)
        for t in (-1, 1):
            p, q = A([x, .02 + t * .40, .10]), A([x, .02 + t * .055, .66])
            k.add(geo.axisuv(geo.sweep('jambe', np.linspace(p, q, 4), .036, 8, power=5), p, q), bo, f)
            k.add(geo.rivet((x + s * .066, .02 + t * .10, .60), (s, 0, 0), .015, k=7), fe, f)
        p, q = A([s * .86, .02, 1.98]), A([s * .56, .02, 2.36])
        k.add(geo.axisuv(geo.sweep('gousset', np.linspace(p, q, 4), .034, 8, power=5), p, q), bo, f)
        for z in (.22, 2.20):
            k.add(geo.box('frette', (x, .02, z), (.071, .076, .026), .004, 1), fe, f)
            k.add(geo.rivet((x, -.057, z), (0, -1, 0), .012, k=7), fe, f)
    k.add(plank((0, .02, 2.44), (1.14, .078, .068), 0, seed=30, bev=.014, wob=.007, cuts=9), bo, f)
    for s in (-1, 1):
        # bouts de poutre coiffés de fer, potences du marteau
        k.add(geo.box('coiffe', (s * 1.13, .02, 2.44), (.030, .085, .075), .006, 1), fe, f)
        k.add(band([(s * .20, -.062, 2.505), (s * .20, .10, 2.512), (s * .20, .22, 2.495), (s * .20, .31, 2.42), (s * .20, .325, 2.375)], .050, .014, (0, .5, 1), 12), fe, f)
        k.add(geo.rivet((s * .20, -.02, 2.520), (0, 0, 1), .015, k=7), fe, f)
        # pitons du disque
        k.add(geo.sweep('piton', [(s * .34, 0, 2.375), (s * .34, 0, HANG + .02), (s * .34, -.018, HANG - .010), (s * .34, 0, HANG - .028), (s * .34, .018, HANG - .010)], .010, 6), fe, f)
    k.add(geo.sweep('axe', [(-.235, .30, 2.40), (.235, .30, 2.40)], .013, 8), fe, f)
    # disque : bord rabattu, couronne, bouton poli
    pr = [(R, .085), (R + .004, .070), (R, .010), (R - .020, -.006), (R - .090, .004), (R - .115, -.010), (.300, -.022), (.270, -.016), (.170, -.026), (.150, -.040), (.100, -.066), (.045, -.078), (.0008, -.080)]
    o = geo.lathe('gong', [(r, z) for r, z in pr], 56, cap=(False, False))
    push(o, lambda P, N: .0035 * NZ(P, 13, 2))
    i = geo.lathe('revers', [(max(r - .012, .0008), z + .012) for r, z in pr], 40, cap=(False, False))
    i.data.flip_normals()
    M = geo.look((0, 0, C), (0, 1, 0), (1, 0, 0))
    for q in (o, i):
        k.add(geo.xf(q, M), br, 'disque', den=1.15 if q is o else .5, keep=q is o, sharp=50)
    geo.outward(o)
    for a in range(18):
        t = a / 18 * 2 * math.pi
        k.add(geo.rivet((math.cos(t) * (R - .052), -.002, C + math.sin(t) * (R - .052)), (0, -1, 0), .011, .5, 6), br, 'disque')
    for s in (-1, 1):
        z1 = C + math.sqrt(R ** 2 - .34 ** 2) - .015
        c, _ = geo.chain([(s * .34, 0, HANG - .012), (s * .34, .004, (HANG + z1) / 2), (s * .34, .030, z1)], .085, .056, .0095, 9, 5)
        k.add(c, fe, 'disque')
    # marteau : bras de frêne, tête de bois cerclée et tampon de cuir, corde qui pend
    m = 'marteau'
    k.add(geo.axisuv(geo.sweep('bras', np.linspace(PM + A([0, 0, .045]), (0, .30, C - .10), 6), .021, 8), PM, (0, .30, 0), .021), bo, m)
    k.add(geo.xf(geo.lathe('moyeu', [(.034, -.050), (.038, -.044), (.038, .044), (.034, .050)], 12), geo.look(PM, (1, 0, 0))), fe, m)
    H = geo.look((0, .30, C), (0, -1, 0), (1, 0, 0))
    k.add(geo.axisuv(geo.xf(geo.lathe('tete', [(.066, -.150), (.078, -.140), (.086, -.02), (.080, .100), (.072, .105)], 16), H), (0, .5, C), (0, .1, C), .08), bo, m)
    for z in (-.105, .070):
        k.add(geo.xf(geo.lathe('cercle', [(.082, z - .016), (.0885, z - .013), (.0885, z + .013), (.082, z + .016)], 16, cap=(False, False)), H), fe, m)
    k.add(geo.xf(geo.lathe('tampon', [(.074, .098), (.079, .115), (.074, .142), (.052, .160), (.001, .166)], 16, cap=(False, False)), H), cu, m)
    zz = np.linspace(C + .02, .62, 14)
    k.add(geo.sweep('corde', np.stack([.012 * np.sin(zz * 9), .455 + .010 * np.sin(zz * 7), zz], 1), .0105, 6), co, m)
    k.add(geo.sweep('attache', [(0, .435, C), (0, .455, C + .025), (0, .458, C - .01)], .012, 6), co, m)
    k.add(geo.lathe('noeud', [(.012, .56), (.026, .575), (.028, .60), (.020, .625), (.011, .64)], 8), co, m) and None
    o = k.obs[-1]
    geo.xf(o, geo.M4(p=(0, .455, 0)))

    def frappe(t):
        back = 34.0
        if t < .30:
            u = t / .30
            h = back * (1 - (1 - u) ** 2)
        elif t < HIT:
            u = (t - .30) / (HIT - .30)
            h = back + (-10.6 - back) * u * u
        else:
            u = t - HIT
            h = 15 * math.exp(-u * 1.9) * math.sin(u * 4.9) - 10.6 * math.exp(-u * 9)
        u = max(0, t - HIT)
        d = -11 * math.exp(-u * 1.55) * math.sin(u * 5.6) if u else 0
        z = min(1, (3 - t) / .5)
        return {'marteau': about(PM, rx((h * z, 0, 0))), 'disque': about((0, 0, HANG), rx((d * z, 0, 0)))}
    finish(k, lambda arm: write_all(arm, S, {'Frappe': (3.0, frappe, False)}), quality=76)
