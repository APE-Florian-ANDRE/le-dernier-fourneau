"""La pioche posée : un pic de Piocheur planté tête en bas, le fer dans la neige et le manche vers le ciel. Un chiffon de sa manche est noué au bout. un peu plus d'un mètre."""
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.f_piocheur import pick

A = np.array


def build():
    k = Kit('p_pioche', 512, maxtri=2600)
    bois = mats.wood('manche', (.15, .085, .042), soot=.5, wear=.8)
    plaque = mats.iron('plaque', (.15, .14, .13), rust=.62, wear=1.2, soot=.4, edge=.004)
    cuir = mats.leather('gaine', (.050, .032, .022), wear=.8, soot=.4, mud=.6, edge=.004)
    toile = mats2.linen('chiffon', (.30, .24, .16), soot=.5, blood=0, band=.03)
    ha, fe, ac, ga = pick()
    # tête en bas : le fer n'entre qu'à demi dans la neige, le manche penche un peu
    M = geo.M4(geo.R('X', 7) @ geo.R('Y', 184), (0, 0, .725))
    k.add(geo.xf(ha, M), bois)
    k.add(geo.xf(ga, M), cuir)
    for o in [*fe, *ac]:
        k.add(geo.xf(o, M), plaque)
    # le chiffon : deux tours serrés, puis deux bouts qui pendent
    for i, z in enumerate((-.225, -.205)):
        a = np.linspace(0, 2 * np.pi, 15)
        k.add(geo.xf(geo.sweep('tour', np.stack([np.cos(a) * .0215, np.sin(a) * .0195, z + .004 * np.sin(a + i)], 1), [.008] * 15, 6, (1, 1.2)), M), toile)
    top = (M @ geo.M4(np.eye(3), (0, .024, -.215)))
    o = A([top[i][3] for i in range(3)], dtype=float)
    for s, n in ((-1, .20), (1, .15)):
        p = geo.smooth_path([tuple(o), tuple(o + A([.030 * s, -.030, -.020])), tuple(o + A([.046 * s, -.042, -n * .55])), tuple(o + A([.036 * s, -.030, -n]))], 12)
        k.add(geo.sweep('bout', p, np.interp(np.linspace(0, 1, 12), [0, .2, 1], [.008, .016, .020]), 6, (1.2, .22), up=(0, 1, 0)), toile)
    finish(k, quality=78)
