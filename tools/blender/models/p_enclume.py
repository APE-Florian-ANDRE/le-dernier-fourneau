"""Enclume bigorne sur son billot cerclé, marteau posé, coin et trous d'usage. Hauteur 0,95 m, bigorne vers +X."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import hoop, grain
from lib.sdf import Solid, decimate, push

A = np.array


def anvil():
    z0 = .545
    so = Solid((-.36, -.19, z0 - .02), (.48, .19, .99), .0062)
    so.box((0, 0, z0 + .030), (.170, .125, .032), .014, 0)
    so.box((0, 0, z0 + .075), (.130, .095, .028), .016, .045)
    so.box((0, 0, z0 + .160), (.078, .062, .080), .022, .060)
    so.box((-.03, 0, z0 + .285), (.215, .080, .062), .008, .050)
    so.box((-.03, 0, z0 + .325), (.215, .080, .024), .005, 0)
    so.box((.165, 0, z0 + .285), (.050, .070, .055), .012, .02)
    so.chain([((.19, 0, z0 + .298), .056), ((.29, 0, z0 + .305), .043), ((.38, 0, z0 + .318), .025), ((.435, 0, z0 + .330), .010)], .02, flat=((0, 0, 1), .86))
    so.chain([((-.18, 0, z0 + .270), .050), ((-.30, 0, z0 + .320), .020)], .03)
    so.box((-.185, .02, z0 + .35), (.012, .012, .08), .001, .002, op='sub')
    so.cone((-.215, -.040, z0 + .30), (-.215, -.040, z0 + .40), .008, .008, .001, op='sub')
    for sx in (-1, 1):
        so.ell((sx * .0, sx * .150, z0 + .015), (.060, .055, .060), .01, op='sub')
    ob = so.mesh('enclume')
    push(ob, lambda P, N: .0016 * NZ(P, 16, 3) - .0045 * np.maximum(NZ(P + 7, 20, 2) - .42, 0) * (np.abs(P[:, 1]) > .055))
    return decimate(ob, 3000)


def build():
    k = Kit('p_enclume', 1024, maxtri=7600)
    fer = mats.iron('enclume', (.135, .128, .124), rust=.35, wear=1.6, soot=.45, edge=.008, rough=.42)
    fe2 = mats.iron('cercle', (.13, .120, .112), rust=.65, wear=1.0, soot=.45, edge=.004)
    bo = mats.wood('billot', (.150, .092, .052), wear=.7, soot=.55, mud=.5, edge=.008)
    ma = mats.wood('manche', (.20, .12, .06), wear=.8, soot=.4, edge=.002)
    k.add(anvil(), fer, den=1.3, keep=True, sharp=50)
    # billot : tronc fendu, écorcé
    a = np.linspace(0, 2 * math.pi, 44, endpoint=False)
    rows = []
    for z, r in ((0, .300), (.02, .318), (.10, .312), (.28, .305), (.44, .308), (.525, .303), (.548, .292)):
        q = np.stack([np.cos(a) * 2, np.sin(a) * 2, 0 * a + z * .6], 1).astype(np.float32)
        sp = np.exp(-((a - 4.1) / .045) ** 2) * .030 + np.exp(-((a - 1.2) / .035) ** 2) * .020
        rr = r + .018 * NZ(q, 1.0, 2) + .006 * NZ(q * 5, 1.0) - sp
        rows.append(np.stack([np.cos(a) * rr, np.sin(a) * rr, 0 * a + z + (.006 * NZ(q * 3 + 5, 1.0) if z > .5 else 0)], 1))
    b = geo.outward(geo.grid('billot', A(rows), True, cap=(True, True)))
    k.add(geo.axisuv(b, (0, 0, 0), (0, 0, .5), .3), bo, den=.9)
    for z in (.115, .425):
        k.add(hoop(.320, z, .044, .006, 44), fe2)
        k.add([geo.rivet((math.cos(t) * .325, math.sin(t) * .325, z), (math.cos(t), math.sin(t), 0), .012, k=7) for t in (.2, 1.6, 2.9, 4.6, 5.6)], fe2)
    # crampons tenant la semelle
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = geo.smooth_path([(sx * .120, sy * .096, .612), (sx * .130, sy * .140, .608), (sx * .134, sy * .150, .570), (sx * .134, sy * .150, .520)], 9)
            k.add(geo.sweep('crampon', p, .0095, 6, (1.3, .8)), fe2)
    # marteau posé contre la table et tranche plantée dans le trou carré
    M = geo.M4(geo.R('Z', 24) @ geo.R('Y', 90), (.00, -.01, .914))
    k.add(geo.xf(grain(geo.sweep('manche', [(0, 0, z) for z in np.linspace(-.20, .15, 7)], [.0145, .0135, .012, .012, .0125, .011, .0105], 8), 2), M), ma)
    h = geo.box('tete', (0, 0, .150), (.020, .060, .021), .005, 2)
    k.add(geo.xf(h, M), fer, den=1.2)
    k.add(geo.box('tranche', (-.185, .02, .925), (.013, .020, .030), .003, 2, taper=(.35, 1.0)), fer)
    finish(k)
