"""Un caillou de rivière, usé, avec une veine claire : ce que chacun pose au conseil. 5 cm."""
import numpy as np
from lib import geo, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.sdf import Solid, decimate, push


def build():
    k = Kit('p_caillou', 256, maxtri=420)
    pi = mats2.horn('galet', (.300, .285, .260), soot=.15, mud=.2)
    so = Solid((-.034, -.028, -.004), (.034, .028, .036), .0028)
    so.ell((0, 0, .0155), (.0255, .0190, .0150), 0)
    so.ell((.007, .003, .0175), (.0165, .0150, .0125), .008)
    b = so.mesh('galet')
    push(b, lambda P, N: (.0012 * NZ(P, 55, 2)).astype(np.float32))
    decimate(b, 360)
    k.add(b, pi)
    finish(k, quality=76)
