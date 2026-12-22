"""Charpente et ferrures d'accessoires : planches usées, cerclages, clous, bandes pliées."""
import math
import numpy as np
from . import geo
from .body import NZ
from .sdf import coords, set_coords

A = np.array


def grain(ob, axis, off=0.0):
    """duv.v le long du fil du bois."""
    li, _, _ = geo.loops(ob)
    P = coords(ob)[li]
    o = [i for i in range(3) if i != axis]
    return geo._setuv(ob, np.stack([P[:, o[0]] + P[:, o[1]] + off * .37, P[:, axis] + off * 1.7], 1))


def plank(c, h, axis=0, rot=None, seed=0, bev=.004, wob=.004, cuts=5):
    """Planche de demi-dimensions h, fil selon axis (0 x, 1 y, 2 z), chants irréguliers."""
    n = cuts
    t = np.linspace(-1, 1, n)
    o = [i for i in range(3) if i != axis]
    b0 = min(bev, h[o[0]] * .6, h[o[1]] * .6)
    a, b = h[o[0]], h[o[1]]
    sec = [(-a + b0, -b), (a - b0, -b), (a, -b + b0), (a, b - b0), (a - b0, b), (-a + b0, b), (-a, b - b0), (-a, -b + b0)]
    P = np.empty((n, 8, 3))
    for i, k in enumerate(t):
        P[i, :, axis] = k * h[axis]
        for j, (u, v) in enumerate(sec):
            q = A([[k * h[axis] * 3 + seed * 1.3, j * .9, seed * 2.1]], np.float32)
            w = wob * float(NZ(q, 1.0, 2)[0])
            P[i, j, o[0]], P[i, j, o[1]] = u + w * np.sign(u), v + w * .6 * np.sign(v)
    ob = geo.outward(geo.grid('planche', P, True, cap=(True, True)))
    grain(ob, axis, seed)
    M = geo.M4(rot, c)
    return geo.xf(ob, M)


def hoop(r, z, w=.040, t=.004, n=40, c=(0, 0), sq=1.0, slope=0.0):
    """Cerclage de fer plat autour de Z ; slope : évasement."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    pr = [(r - slope * w / 2, z - w / 2), (r + t - slope * w / 2, z - w / 2 + t * .4), (r + t + slope * w / 2, z + w / 2 - t * .4), (r + slope * w / 2, z + w / 2)]
    P = [np.stack([c[0] + np.sin(a) * q, c[1] - np.cos(a) * q * sq, np.full(n, zz)], 1) for q, zz in pr]
    return geo.outward(geo.grid('cercle', A(P), True, thick=t * .8))


def band(pts, w, t, up, n=0):
    p = geo.smooth_path(pts, n) if n else A(pts, float)
    return geo.strap('ferrure', p, w, t, up)


def nails(pts, d, r=.009, k=6):
    return [geo.rivet(p, d, r, .6, k) for p in pts]
