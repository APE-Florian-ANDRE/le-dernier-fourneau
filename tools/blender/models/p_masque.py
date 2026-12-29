"""Le masque ôté : un masque de Rôdeur posé à plat, face au ciel, braise éteinte ; ses deux lanières pendent, dénouées et entières. 40 cm."""
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.f_rodeur import mask

A = np.array


def build():
    k = Kit('p_masque', 512, maxtri=3200)
    chaux = mats2.wax('chaux', (.66, .61, .52), soot=.50)
    cuir = mats.leather('laniere', (.060, .036, .022), wear=.8, soot=.4, mud=.4, edge=.003)
    noir = mats.cloth('creux', (.012, .011, .010), weave=150, soot=.8)
    # visage vers le haut, menton vers l'avant, un peu enfoncé d'un côté
    M = geo.M4(geo.R('Y', 7) @ geo.R('X', -90), (0, 0, -.016))
    k.add(geo.xf(mask(), M), chaux, keep=True)
    k.add(geo.box('fond', (0, -.020, .010), (.046, .085, .004), .002, 1), noir)
    for s in (-1, 1):
        p = geo.smooth_path([(s * .064, -.010, .016), (s * .105, -.030, .010), (s * .150, .010 * s, .007), (s * .175, .060, .006), (s * .150, .115, .006), (s * .185, .165, .007)], 18)
        k.add(geo.sweep('laniere', p, [.0052] * 18, 6, (1.9, .55), up=(0, 0, 1)), cuir)
    finish(k, quality=78)
