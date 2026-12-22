"""Dague de Sifa : lame étroite à arête, ricasso percé, fusée cordée, pommeau en ergot de bronze."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3
from lib.bake import Kit, finish
from lib.sdf import Noise
from models.w_epee import wrap_grip

A = np.array


def leaf(z0, z1, wf, tf, rows=70, ridge=1.0, nick=.0006, seed=3):
    """Lame losangée : wf(k), tf(k) demi-largeur et demi-épaisseur, k de 0 à 1."""
    nz = Noise(seed)
    x = A([-1, -.90, -.62, -.30, -.05, .05, .30, .62, .90, 1.0])
    y = A([.05, .16, .44, .72, 1, 1, .72, .44, .16, .05])
    y = y * ridge + (1 - ridge) * np.sqrt(np.clip(1 - x ** 2, .002, 1))
    P = []
    for k in np.concatenate([np.linspace(0, .85, rows - 18), np.linspace(.86, 1, 18)]):
        w, t, z = max(wf(k), .0004), max(tf(k), .0002), z0 + (z1 - z0) * k
        n = np.maximum(nz(A([[z * 110, 3.0, 0], [z * 110, 9.0, 0]], np.float32), 1.0) - .60, 0) * 5 * nick
        X = x * w
        X[-1] -= min(n[0], w * .4); X[0] += min(n[1], w * .4)
        P.append(np.concatenate([np.stack([X, y * t, 0 * x + z], 1), np.stack([X[::-1], -y[::-1] * t, 0 * x + z], 1)]))
    ob = geo.outward(geo.grid('lame', A(P), True, cap=(True, True)))
    f = np.abs(np.tile(np.concatenate([x, x[::-1]]), rows))
    return geo.attr(ob, 'fil', f[:len(ob.data.vertices)]) or ob


def build():
    k = Kit('w_dague', 2048)
    st = mats3.blade('lame', (.36, .37, .385), stain=.2, rust=.08)
    br = mats.bronze('bronze', (.42, .25, .105), patina=.4, soot=.45, edge=.0012)
    ir = mats.iron('fer', (.15, .143, .137), rust=.25, wear=1.0, soot=.45, edge=.0012, rough=.42)
    le = mats.leather('fusee', (.046, .030, .026), wear=.7, soot=.35, mud=0, crack=.5, edge=.0012, rough=.5, grain=.4)
    tr = mats2.linen('ruban', (.34, .055, .035), soot=.5, blood=0, mud=.1, band=.02)
    w = lambda q: .0155 * (1 - .18 * q) * (1 - max(0, (q - .55) / .45) ** 1.9) + .0016 * math.sin(q * math.pi * 1.2)
    t = lambda q: .0040 * (1 - .55 * q)
    k.add(leaf(.068, .305, w, t, 90), st, den=1.4, sharp=20)
    k.add(geo.box('ricasso', (0, 0, .070), (.0162, .0052, .014), .0014, 3), ir)
    # garde : croissant de fer, pointes tournées vers la lame
    u = np.linspace(-1, 1, 34)
    P = np.stack([u * .041, 0 * u, .053 + .017 * np.abs(u) ** 2.4], 1)
    rr = .0068 - .0030 * np.abs(u) ** 1.5
    rr[[0, -1]] *= .35
    k.add(geo.sweep('garde', P, rr, 14, (1.0, 1.0), up=(0, 0, 1), power=2.8), ir)
    for sy in (-1, 1):
        k.add(geo.xf(geo.lathe('rosette', [(.0082, 0), (.0082, .0015), (.0060, .0032), (.0040, .0026), (.0025, .0046), (.0003, .0050)], 24, cap=(False, False)), geo.look((0, sy * .0062, .054), (0, sy, 0))), br)
    k.add(wrap_grip(-.052, .044, .0112, .0092, 15, cord=.0014, rows=130, n=20, belly=.0018), le)
    for z in (-.053, .045):
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
        k.add(geo.sweep('virole', np.stack([np.cos(a) * .0122, np.sin(a) * .0102, 0 * a + z], 1), .0021, 8, up=(0, 0, 1), closed=True), br)
    # pommeau en ergot recourbé
    P = geo.smooth_path([(0, 0, -.054), (.001, 0, -.066), (.007, 0, -.079), (.019, 0, -.086)], 20)
    k.add(geo.sweep('ergot', P, np.interp(np.linspace(0, 1, 20), [0, .25, .5, .85, 1], [.0095, .0118, .0105, .0055, .0012]), 16, (1, .82), up=(0, 1, 0)), br)
    for s in (0, 1):  # ruban noué sous la garde
        P = geo.smooth_path([(-.011, 0, -.050), (-.018 - .004 * s, .006, -.070), (-.013 + .010 * s, .010, -.095), (-.022 + .014 * s, .008, -.122 + .02 * s)], 18)
        k.add(geo.strap('ruban', P, .0085, .0010, (.3, 1, .1)), tr)
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    k.add(geo.sweep('noeud', np.stack([np.cos(a) * .0128, np.sin(a) * .0108, 0 * a - .048], 1), .0026, 7, (1.4, .8), up=(0, 0, 1), closed=True), tr)
    finish(k)
