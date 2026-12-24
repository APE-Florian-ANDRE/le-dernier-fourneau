"""Épée longue de la garde des feux : lame à gorge, garde tombante, fusée de cuir et de fil, pommeau à facettes."""
import math
import numpy as np
from lib import geo, mats, mats3
from lib.bake import Kit, finish
from lib.sdf import Noise

A = np.array


def blade(z0=.095, z1=.955, w0=.0275, w1=.017, t0=.0052, t1=.0028, rows=110, nick=.0009, seed=4):
    nz = Noise(seed)
    s = np.concatenate([np.linspace(0, .86, rows - 26), np.linspace(.866, 1, 26)])
    P = []
    for k in s:
        z = z0 + (z1 - z0) * k
        w = w0 + (w1 - w0) * min(k / .86, 1)
        t = t0 + (t1 - t0) * k
        if k > .86:
            q = (k - .86) / .14
            w *= math.sqrt(max(1 - q ** 1.7, 0)) + .0004
            t *= (1 - q * .75)
        g = max(0, 1 - max(0, (k - .60) / .08)) if k < .68 else 0  # gorge
        g = min(g, 1)
        n = nz(A([[z * 38, 1.0, 0], [z * 38, 7.0, 0]], np.float32), 1.0, 3)
        n2 = np.maximum(nz(A([[z * 90, 3.0, 0], [z * 90, 9.0, 0]], np.float32), 1.0) - .62, 0) * 5
        er, el = nick * (.15 * n[0] + n2[0]), nick * (.15 * n[1] + n2[1])
        x = A([-1, -.93, -.70, -.40, -.27, -.13, 0, .13, .27, .40, .70, .93, 1.0])
        y = A([0.03, .16, .62, .97, .94, .60, .50, .60, .94, .97, .62, .16, .03]) * g + A([.03, .13, .42, .72, .82, .93, 1, .93, .82, .72, .42, .13, .03]) * (1 - g)
        X = x * w
        X[-1] -= er; X[0] += el
        top = np.stack([X, y * t, np.full(13, z)], 1)
        bot = np.stack([X[::-1], -y[::-1] * t, np.full(13, z)], 1)
        P.append(np.concatenate([top, bot]))
    ob = geo.outward(geo.grid('lame', A(P), True, cap=(True, True)))
    f = np.abs(np.tile(np.concatenate([x, x[::-1]]), rows))
    geo.attr(ob, 'fil', f[:len(ob.data.vertices)])
    return ob


def wrap_grip(z0, z1, rx, ry, turns, cord=.0021, rows=110, n=20, belly=.0012):
    """Fusée ovale gainée de cuir, nervures en hélice."""
    P = []
    for z in np.linspace(z0, z1, rows):
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        k = (z - z0) / (z1 - z0)
        h = ((k * turns + a / (2 * math.pi)) % 1)
        b = cord * np.exp(-((h - .5) / .16) ** 2) + belly * math.sin(k * math.pi)
        P.append(np.stack([np.cos(a) * (rx + b), np.sin(a) * (ry + b), np.full(n, z)], 1))
    return geo.outward(geo.grid('fusee', A(P), True, cap=(True, True)))


def guard_arm(sx, L=.105, z=.083, drop=.026):
    k = np.linspace(0, 1, 18)
    p = np.stack([sx * k * L, 0 * k, z - drop * k ** 2.2], 1)
    r = .0078 - .0022 * np.sin(k * math.pi * .9) + .0052 * np.clip((k - .82) / .18, 0, 1) ** 1.4
    r[-1] *= .72
    return geo.sweep('quillon', p, r, 16, (1.0, .82), up=(0, 0, 1), power=3.2)


def build():
    k = Kit('w_epee', 2048, maxtri=14900)
    st = mats3.blade('lame', (.31, .32, .335), stain=.0, rust=.05)
    ir = mats.iron('garde', (.16, .15, .145), rust=.28, wear=1.0, soot=.45, edge=.0015, rough=.42)
    br = mats.bronze('laiton', (.45, .27, .11), patina=.35, soot=.45, edge=.0012)
    le = mats.leather('fusee', (.075, .034, .018), wear=.7, soot=.45, mud=0, crack=.5, edge=.0015, rough=.5, grain=.5)
    k.add(blade(), st, den=1.25, sharp=22)
    # écusson de garde et flamme découpée sur la lame
    k.add(geo.box('ecusson', (0, 0, .084), (.019, .0135, .013), .004, 3), ir)
    for sx in (-1, 1):
        k.add(guard_arm(sx), ir)
        k.add(geo.xf(geo.sweep('bague', [(math.cos(a) * .0088, math.sin(a) * .0074, 0) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)], .0017, 8, up=(0, 0, 1), closed=True),
                     geo.look((sx * .066, 0, .0735), (sx, 0, -.28))), br)
    lang = [(-.0125, 0), (.0125, 0), (.0135, .018), (.0075, .036), (.0045, .030), (0, .050), (-.0045, .030), (-.0075, .036), (-.0135, .018)]
    for sy in (-1, 1):
        k.add(geo.xf(geo.plate('langue', lang, .0024, .0007, 2), geo.M4(p=(0, sy * .0062, .094))), br)
        k.add(geo.rivet((0, sy * .0137, .084), (0, sy, 0), .0055, k=12), br)
    k.add(wrap_grip(-.112, .072, .0125, .0148, 12), le)
    for z in (-.110, -.020, .068):
        a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        k.add(geo.sweep('virole', np.stack([np.cos(a) * .0140, np.sin(a) * .0163, 0 * a + z], 1), .0026, 8, up=(0, 0, 1), closed=True), br)
    # pommeau : disque à huit pans, bouton rivé
    pr = []
    for r, y in ((.0165, -.0145), (.0215, -.0095), (.0235, -.003), (.0235, .003), (.0215, .0095), (.0165, .0145)):
        a = np.linspace(0, 2 * math.pi, 8, endpoint=False) + math.pi / 8
        pr.append(np.stack([np.cos(a) * r, 0 * a + y, np.sin(a) * r - .137], 1))
    k.add(geo.bevel(geo.outward(geo.grid('pommeau', A(pr), True, cap=(True, True))), .0011, 2, 18), ir)
    for sy in (-1, 1):
        k.add(geo.xf(geo.lathe('bouton', [(.0105, -.002), (.0105, .001), (.0088, .0022), (.0060, .0016), (.0045, .0034), (.0004, .0042)], 22, cap=(False, False)), geo.look((0, sy * .0145, -.137), (0, sy, 0))), br)
    k.add(geo.lathe('rivure', [(.0062, -.166), (.0072, -.161), (.0072, -.156)], 14), br)
    finish(k)
