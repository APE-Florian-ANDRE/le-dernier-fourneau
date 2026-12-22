"""Arc de Sifa : bois recourbé doublé de corne, poignée gainée, ferrures de bronze, corde vers -Y Blender (+Z du jeu)."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.w_epee import wrap_grip

A = np.array
HL = .70                      # demi-hauteur
YS = -.165                    # plan de la corde au repos


def spine(n=60):
    """Demi-branche supérieure : poignée droite, ventre tendu, poupée recourbée vers l'avant (+Y)."""
    return geo.smooth_path([(0, .0, .0), (0, .0, .07), (0, .008, .13), (0, .010, .24), (0, -.020, .38), (0, -.078, .52), (0, -.138, .62), (0, -.158, .665), (0, -.146, .70)], n)


def build():
    k = Kit('w_arc', 2048, maxtri=14500)
    bo = mats.wood('if', (.155, .078, .034), wear=.6, soot=.4, edge=.002, rough=.42)
    co = mats2.horn('corne', (.075, .050, .033), soot=.0, mud=0)
    le = mats.leather('poignee', (.070, .034, .020), wear=.8, soot=.4, mud=0, crack=.5, edge=.0012, grain=.5)
    br = mats.bronze('bronze', (.42, .25, .105), patina=.4, soot=.45, edge=.0014)
    fi = mats2.rope('ligature', (.28, .055, .032), turns=230, soot=.4)
    cd = mats2.rope('corde', (.42, .36, .27), turns=330, soot=.25)
    p = spine()
    v = np.linspace(0, 1, len(p))
    w = np.interp(v, [0, .1, .2, .45, .8, .93, 1], [.0135, .0140, .0190, .0185, .0115, .0085, .0050])
    t = np.interp(v, [0, .1, .2, .45, .8, .93, 1], [.0155, .0150, .0098, .0082, .0062, .0066, .0045])
    for sz in (1, -1):
        q = p * A([1, 1, sz])
        tg = np.gradient(q, axis=0)
        tg /= np.linalg.norm(tg, axis=1)[:, None]
        nr = np.cross((1.0, 0, 0), tg)
        nr *= np.sign(nr[:, 1])[:, None]
        an = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        sq = lambda c: np.sign(c) * np.abs(c) ** .62

        def lam(o, kt, kw=1.0, a=0, b=60):
            P = [q[i] + nr[i] * o * t[i] + np.stack([sq(np.cos(an)) * w[i] * kw, 0 * an, 0 * an], 1) + sq(np.sin(an))[:, None] * nr[i] * t[i] * kt for i in range(a, b)]
            ob = geo.outward(geo.grid('branche', A(P), True, cap=(True, True)))
            return geo.axisuv(ob, (0, 0, 0), (0, 0, sz), .013)
        k.add(lam(.22, .70), bo)
        k.add(lam(-.62, .30, .96, 6), co)                 # doublure de corne côté ventre
        # ligatures de fil rouge
        for c0, turns in ((.27, 7), (.55, 8), (.86, 6)):
            i = c0 * 59
            th = np.linspace(0, turns * 2 * math.pi, turns * 16)
            ii = i + (th / th[-1] - .5) * turns * .0040 / HL * 59 * 1.0
            P = []
            for j, a in zip(ii, th):
                f = lambda M: A([np.interp(j, np.arange(60), M[:, d]) for d in range(3)])
                P.append(f(q) + A([1, 0, 0]) * sq(math.cos(a)) * (np.interp(j, range(60), w) + .0008) + f(nr) * (sq(math.sin(a)) * np.interp(j, range(60), t) * .95 - .0006))
            k.add(geo.sweep('ligature', P, .0017, 5, up=(0, 0, 1)), fi)
        # poupées de bronze, encoche
        P = q[55:]
        k.add(geo.sweep('poupee', P, np.linspace(.0085, .0058, 5), 12, (1.15, 1), up=(1, 0, 0)), br)
        k.add(geo.sweep('bec', geo.smooth_path([q[-1], q[-1] + A([0, .010, sz * .010]), q[-1] + A([0, .022, sz * .010])], 8), np.linspace(.0062, .0012, 8), 10, up=(1, 0, 0)), br)
        a = np.linspace(0, 2 * math.pi, 24, endpoint=False)
        k.add(geo.sweep('virole', np.stack([np.cos(a) * .0175, np.sin(a) * .0180, 0 * a + sz * .066], 1), .0030, 8, up=(0, 0, 1), closed=True), br)
    k.add(wrap_grip(-.066, .066, .0155, .0165, 13, cord=.0015, rows=120, n=22, belly=.0018), le)
    # repose-flèche de corne et corde à trois tranchefils
    k.add(geo.sweep('repose', geo.smooth_path([(.010, .004, .076), (.022, .000, .078), (.032, -.004, .083)], 10), np.linspace(.0052, .0018, 10), 9), co)
    zt = .664
    z = np.linspace(-zt, zt, 90)
    y = np.interp(np.abs(z), [0, .60, zt], [YS - .012, YS - .008, YS + .000])
    k.add(geo.sweep('corde', np.stack([0 * z, y, z], 1), .0018, 7), cd, den=.8)
    for c0, L in ((0, .055), (-.60, .035), (.60, .035)):
        zz = np.linspace(c0 - L, c0 + L, 40)
        k.add(geo.sweep('tranchefil', np.stack([0 * zz, np.interp(np.abs(zz), np.sort(np.abs(z[45:])), y[45:]), zz], 1), .0029 + .0003 * (np.arange(40) % 2), 8), fi)
    # breloque : trois perles de braise éteinte au bas de la poignée
    P = geo.smooth_path([(0, .018, -.068), (.004, .024, -.090), (0, .022, -.115), (.002, .023, -.140)], 14)
    k.add(geo.sweep('fil', P, .0011, 6), fi)
    for i, z0 in enumerate((-.112, -.126, -.142)):
        k.add(geo.xf(geo.lathe('perle', [(.0004, -.0055), (.0045, -.0032), (.0058, 0), (.0045, .0032), (.0004, .0055)], 14), geo.M4(p=(.001, .0225, z0))), br if i != 1 else co)
    finish(k)
