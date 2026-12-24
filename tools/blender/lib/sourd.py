"""Marques communes des Sourds : braise derrière le masque, plomb coulé dans les oreilles, chair livide, lambeaux."""
import math
import numpy as np
from . import geo, gear, body
from .nodes import G
from .rig import unit
from .sdf import Solid, coords, decimate, push

A = np.array


def lueur(name='lueur', deep=(.75, .055, .004), hot=(1.0, .36, .045), scale=1.0):
    """Feu couvant : cœur clair, veines sombres. Le jeu en règle l'ardeur."""
    g = G(name)
    n1, n2 = g.noise(20 * scale, 4, .6), g.noise(70 * scale, 4, .6)
    k = (n1 * .65 + n2 * .35).step(.36, .62)
    em = g.mix(deep, hot, k)
    return g.finish((.05, .015, .008), .8, 0.0, n2 * .002, emit=em, bevel=0)


def braise(S, r=(.062, .080, .104), at=(0, .004, -.006), n=14):
    """Boule de feu logée derrière un masque (repère de tête de 1,80 m)."""
    t = np.linspace(0, math.pi, n)
    ob = geo.lathe('lueur', [(max(math.sin(a), .004), -math.cos(a)) for a in t], 20)
    M = np.eye(4)
    M[:3, :3] = np.diag(r)
    M[:3, 3] = at
    return gear.head_piece(S, geo.xf(ob, M))


def plomb(S, x=.074, y=.012, z=.0, r=.026, seed=1, tri=520):
    """Plomb fondu versé dans les oreilles : galette et coulures figées."""
    rg = np.random.default_rng(seed)
    out = []
    for sx in (-1, 1):
        so = Solid((-.05 + sx * x, y - .08, z - .17), (.05 + sx * x, y + .08, z + .07), .0045)
        so.ell((sx * x, y, z), (.013, r, r * 1.15), 0)
        for i in range(4):
            yy = y + (i - 1.5) * r * .55
            L = rg.uniform(.035, .115)
            so.cone((sx * x, yy, z), (sx * (x - .012 * L / .1), yy - .004, z - L), .009, .0055, .008)
            so.ell((sx * (x - .012 * L / .1), yy - .004, z - L), (.007, .008, .010), .006)
        ob = so.mesh('plomb')
        out.append(gear.head_piece(S, decimate(ob, tri)))
    return out


def crane(S, infl=.004, tri=1100, neck=.030, jaw=True, vox=.0065):
    """Tête nue et cou décharné, tendons compris."""
    c, r = gear.hc(S)
    J, H = S.j, S.H
    so = Solid(c - .24, c + .24, vox)
    so.ell(c + A([0, r[1] * .26, .006]), r * A([1, .84, 1]) + infl, 0)
    if jaw:
        so.ell(c + A([0, -r[1] * .22, -r[2] * .72]), r * A([.62, .56, .40]), .02)
    b = J['neck'] + A([0, .004, -.03])
    so.cone(c + A([0, .018, -r[2] * .5]), b, neck * H, neck * 1.18 * H, .02)
    for sx in (-1, 1):
        so.cone(c + A([sx * r[0] * .7, .004, -r[2] * .45]), J['neck'] + A([sx * .022 * H, -.030 * H, -.004]), .0085 * H, .0075 * H, .012)
    ob = so.mesh('crane')
    decimate(ob, tri)
    geo.axisuv(ob, b, c + A([0, 0, .1]), .08)
    return ob


def chair(S, g=.9, infl=0.0, belly=0.0, chest=1.0, cotes=.0, to=1.05, vox=.009, tri=3600, sleeves='lr', extra=None):
    """Torse nu, bras compris. cotes : relief des côtes (m)."""
    H, J = S.H, S.j
    w = max(abs(J['wr_l'][0]), .25 * H) + .12
    so = Solid((-w, min(-.26 * H - belly, J['neck'][1] - .16 * H), .40 * H), (w, .24 * H, J['top'][2]), vox)
    body.torso(so, S, g, infl, belly, chest)
    body.arms(so, S, g, infl, to, side=sleeves)
    so.cone(J['neck'], J['head'], .032 * H, .030 * H, .03)
    for sx in (-1, 1):   # pectoraux et omoplates
        so.ell(J['chest'] + A([sx * .042 * H, -.048 * H * g, .048 * H]), A([.040, .022, .030]) * H * g, .03)
        so.ell(J['chest'] + A([sx * .050 * H, .050 * H * g, .060 * H]), A([.026, .008, .046]) * H * g, .03)
    if extra:
        extra(so)
    ob = so.mesh('chair')
    if cotes:
        zc, zs, l = J['chest'][2] + .035 * H, J['spine'][2] + .01 * H, .024 * H

        def f(P, N):
            m = np.clip((P[:, 2] - zs) / (.03 * H), 0, 1) * np.clip((zc - P[:, 2]) / (.03 * H), 0, 1)
            m = m * np.clip((.115 * H - np.abs(P[:, 0])) / (.02 * H), 0, 1) * np.clip((np.abs(P[:, 0]) - .014 * H) / (.02 * H), 0, 1)
            ph = (P[:, 2] + np.abs(P[:, 0]) * .45 - P[:, 1] * .25) / l * 2 * math.pi
            hol = np.exp(-((P[:, 2] - J['spine'][2]) / (.035 * H)) ** 2) * (P[:, 1] < 0) * .012 * np.clip(1 - np.abs(P[:, 0]) / (.09 * H), 0, 1)
            return cotes * m * (np.sin(ph) * .8 - .2) - hol
        push(ob, f)
    decimate(ob, tri)
    return body.dominant_uv(ob, S, ['spine', 'chest', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r'])


def bas(S, g=.9, top=.62, tri=950, seed=4, pointe=True):
    """Jambe bandée jusque sous le genou, pied compris."""
    return body.boots(S, g, top=top * S.j['kn_l'][2] / S.H, tri=tri, seed=seed)


def enclume(L=.36, h=.13, w=.085, vox=.010, tri=1300):
    """Enclume de forge centrée : corne vers +X, table vers +Z."""
    so = Solid((-L * 1.3, -w * 2.2, -h * 1.5), (L * 2.0, w * 2.2, h * 1.5), vox)
    so.box((0, 0, h * .62), (L * .78, w, h * .34), .012, 0)
    so.cone((L * .70, 0, h * .66), (L * 1.62, 0, h * .88), w * .92, .012, .02, flat=((0, 0, 1), .8))
    so.box((-L * .90, 0, h * .78), (L * .20, w * .82, h * .17), .010, .01)
    so.box((0, 0, -h * .10), (L * .34, w * .72, h * .55), .02, .05)
    so.box((0, 0, -h * .88), (L * .58, w * 1.18, h * .22), .014, .04)
    so.box((-L * .55, 0, h * 1.0), (.016, .016, .05), .002, .002, op='sub')
    ob = so.mesh('enclume')
    push(ob, lambda P, N: .004 * body.NZ(P, 9, 3) - .008 * np.maximum(body.NZ(P + 3, 13, 2) - .45, 0) * 2)
    return decimate(ob, tri)
