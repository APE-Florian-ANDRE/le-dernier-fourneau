"""Marques que le héros porte aux bras. Z : le long de l'avant-bras, 0 au coude, le poignet à 27,5 cm. Les rayons suivent le canon d'acier de fps_arms.py."""
import math
import numpy as np
from lib import geo

A = np.array


def rad(u):
    """Rayon du canon d'acier à cette distance du coude."""
    s = min(1, max(0, (u - .085) / .18))
    return .0565 - .0165 * s ** .9 + .004 * abs(s * 2 - 1) ** 8 + .0012


def at(a, r, z):
    """Le canon est un peu aplati."""
    return A([math.cos(a) * r * 1.02, math.sin(a) * r * .97, z])


def turn(name, u0, u1, w, a0=0.0, turns=1.0, lift=.0014, thick=.0012, n=40, seed=0):
    """Une bande de tissu enroulée de u0 à u1."""
    P = []
    for i, t in enumerate(np.linspace(0, 1, n)):
        a, u = a0 + t * turns * 2 * math.pi, u0 + (u1 - u0) * t
        P.append([at(a, rad(u + k * w) + lift + .0007 * math.sin(a * 5 + seed + k * 7) + .0009 * (1 - (2 * k) ** 2), u + k * w + .0009 * math.sin(a * 3 + seed)) for k in (-.5, -.25, 0, .25, .5)])
    return geo.outward(geo.grid(name, A(P), thick=thick))


def tail(name, a, u, L, w, side, seed, lift=.006):
    """Un pan libre : il part du nœud et retombe vers le coude."""
    P = []
    for t in np.linspace(0, 1, 14):
        b, z = a + side * (.10 + .55 * t), u - L * t
        r = rad(z) + lift * (1 - .4 * t) + .0022 * math.sin(t * 8 + seed)
        ww = w * (1 - .18 * t)
        P.append([at(b + k * ww / .045, r + .0008 * math.sin(k * 6 + t * 9 + seed), z + side * k * ww * .35 - (.004 * (1 - abs(k) * 2) * -1 if t == 1 else 0)) for k in (-.5, 0, .5)])
    return geo.outward(geo.grid(name, A(P), thick=.0011))


def knot(name, a, u, s=1.0):
    p = at(a, rad(u) + .0055, u)
    return geo.xf(geo.box(name, (0, 0, 0), (.0052 * s, .0062 * s, .0068 * s), .0028, 3), geo.M4(geo.R('Z', math.degrees(a)), p))
