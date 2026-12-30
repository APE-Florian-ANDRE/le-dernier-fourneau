"""Virole gravée par Maud, serrée sur le manche : un nom en neuf traits, où il reste du feu. Z : le long de l'arme."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('m_virole', 512, maxtri=2600)
    ac = mats.steel('acier', (.40, .38, .35), grime=.55, rust=.15, edge=.0010)
    em = mats2.ember('nom', 1.1)
    k.add(geo.lathe('virole', [(.0178, -.0095), (.0208, -.0095), (.0218, -.0085), (.0218, -.0068), (.0206, -.0060), (.0206, .0060), (.0218, .0068), (.0218, .0085), (.0208, .0095), (.0178, .0095)], 40, cap=(False, False)), ac)
    # Traits du nom : droits ou penchés, comme on frappe au burin.
    for i, (lean, h, dz) in enumerate(((0, .0042, 0), (24, .0040, 0), (-24, .0040, 0), (0, .0022, .0018), (90, .0022, -.0005), (0, .0042, 0), (30, .0030, -.0008), (-30, .0030, .0008), (0, .0042, 0))):
        a = math.radians(-128 + 32 * i)
        B = np.eye(4); B[:3, 0] = [math.cos(a), math.sin(a), 0]; B[:3, 2] = [0, 0, 1]; B[:3, 1] = np.cross(B[:3, 2], B[:3, 0]); B[:3, 3] = [math.cos(a) * .0206, math.sin(a) * .0206, dz]
        k.add(geo.xf(geo.box('trait', (0, 0, 0), (.0007, .0009, h), .0003, 1), B @ geo.M4(geo.R('X', lean))), em)
    finish(k, quality=80)
