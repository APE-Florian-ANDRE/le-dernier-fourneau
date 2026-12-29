"""Le masque dressé : un masque de Rôdeur posé droit sur le menton, face au sentier ; ses lanières recousues tombent de chaque côté. 28 cm."""
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.f_rodeur import mask

A = np.array


def build():
    k = Kit('p_visage', 512, maxtri=3200)
    chaux = mats2.wax('chaux', (.66, .61, .52), soot=.50)
    cuir = mats.leather('laniere', (.060, .036, .022), wear=.8, soot=.4, mud=.4, edge=.003)
    fil = mats.leather('fil', (.300, .200, .110), wear=.3, soot=.1, mud=.1, edge=.002)
    noir = mats.cloth('creux', (.012, .011, .010), weave=150, soot=.8)
    m = mask()
    low = min(v.co.z for v in m.data.vertices)
    M = geo.M4(np.eye(3), (0, 0, -low - .012))
    up = -low - .012
    k.add(geo.xf(m, M), chaux, keep=True)
    k.add(geo.box('fond', (0, -.014, up - .022), (.040, .004, .108), .002, 1), noir)
    # Molles, elles suivent la joue, puis s'affaissent dans la neige ; l'une est plus longue que l'autre.
    for s, n in ((-1, 1.0), (1, .62)):
        p = geo.smooth_path([(s * .058, .006, up + .030), (s * .074, -.004, up + .006), (s * .072, -.018, up - .060), (s * .054, -.030, up - .118), (s * .040, -.040, .030), (s * .046, -.062, .006), (s * (.046 + .050 * n), -.062 - .060 * n, .005), (s * (.046 + .110 * n), -.062 - .046 * n, .005)], 26)
        k.add(geo.sweep('laniere', p, [.0056] * 26, 6, (1.9, .5), up=(0, 1, 0)), cuir)
        for z in (.022, .010, -.002):   # les points de couture, clairs
            k.add(geo.sweep('point', [(s * .062, -.016, up + z + .005), (s * .080, -.016, up + z - .004)], [.0021, .0021], 5), fil)
    finish(k, quality=78)
