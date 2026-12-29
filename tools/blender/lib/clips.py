"""Clips humains paramétrés : repos, marche, course, touche, chancellement, mort."""
import math
import numpy as np
from .anim import Channels, write_clip
from .solve import Track, q2m, m2q, rx
from .rig import unit, basis

A = np.array
tau = 2 * math.pi


def sm(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def step(u, v, T, duty, lift, strike=-16, push=38):
    """Un pied : (décalage, tangage) à la phase u. Le pied d'appui recule exactement à la vitesse v."""
    S = v * T * duty
    if u < duty:
        k = u / duty
        y = S * (k - .5)
        p = strike * (1 - sm(k / .16)) if k < .16 else push * sm((k - .50) / .50) ** 1.35 if k > .50 else 0
        return A([0, y, 0.0]), p
    s = (u - duty) / (1 - duty)
    m = v * T * (1 - duty) * .7
    h = lambda a, b, ma, mb: (2 * s ** 3 - 3 * s ** 2 + 1) * a + (s ** 3 - 2 * s ** 2 + s) * ma + (3 * s ** 2 - 2 * s ** 3) * b + (s ** 3 - s ** 2) * mb
    y = h(S / 2, -S / 2, m, m)
    z = lift * math.sin(math.pi * s ** .85) ** 1.15
    p = push + (push * .25) * math.sin(math.pi * min(1, s / .35)) if s < .35 else push + (strike - push) * sm((s - .35) / .62)
    if s < .35:
        p = push * (1 + .2 * math.sin(math.pi * s / .35))
    return A([0, y, z]), p


class Moves:
    """Réglages d'un personnage. W, S : poses de repos (p, direction, tranchant) dans le repère du buste au repos."""
    def __init__(s, poser, W, Sl, H=1.8, feet=((.03, -.10, 0), (-.03, .10, 0)), fyaw=(14, -22), crouch=.03, lean=6, heavy=1.0, headx=0, rest=None):
        s.p, s.W, s.S, s.H, s.cr, s.lean, s.hv, s.hx = poser, W, Sl, H, max(.0015, crouch - .010), lean, heavy, headx
        # Appuis resserrés sous le bassin, pointes à peine ouvertes.
        s.feet, s.fy = [(f[0] * .7, f[1] * .85, f[2]) for f in feet], [a * .7 for a in fyaw]
        s.rest = rest or {}

    def base(s):
        q = lambda w: m2q(basis(w[1], w[2]))
        return {'hip': A([0, 0, -s.cr * s.H]), 'hipr': A([s.lean * .3, 0, 0.]), 'spine': A([s.lean * .4, 0, 0.]), 'chest': A([s.lean * .5, 0, 0.]), 'head': A([s.hx - s.lean * .8, 0, 0.]),
                'wp': A(s.W[0], float), 'wq': q(s.W), 'sp': A(s.S[0], float), 'sq': q(s.S), 'lh': A([1.0]), 'slide': A([0.0]),
                'foot_l': A(s.feet[0], float) * s.H, 'foot_r': A(s.feet[1], float) * s.H, 'fr_l': A([0, 0, s.fy[0]], float), 'fr_r': A([0, 0, s.fy[1]], float),
                **{k: A(v, float) for k, v in s.rest.items()}}

    def idle(s, T=3.2, breath=1.0, look=8):
        def f(t):
            a = t / T * tau
            c = s.base()
            b = math.sin(a * 2)
            c['hip'] += A([.012 * math.sin(a), 0, -.004 * b * breath]) * s.H
            c['hipr'] += A([0, 1.6 * math.sin(a), 1.5 * math.sin(a + .5)])
            c['spine'] += A([.8 * b * breath, -1.2 * math.sin(a), 0])
            c['chest'] += A([-1.8 * b * breath, -1.0 * math.sin(a - .3), 1.5 * math.sin(a + 1.2)])
            c['head'] += A([1.5 * math.sin(a * 2 - 1), 2.5 * math.sin(a + 2), look * math.sin(a - .8) + look * .4 * math.sin(3 * a)])
            c['wp'] += A([.004 * math.sin(a), 0, .007 * math.sin(a * 2 - .7) * breath]) * s.H
            c['sp'] += A([.003 * math.sin(a + 1), 0, .008 * math.sin(a * 2 - .9) * breath]) * s.H
            return s.p(c)
        return T, f, True

    def gait(s, v, T, duty, lift, run=False, bob=.018, sway=.016, twist=7, lean=None, arm=.06, limp=0.0, width=.80, pitch=(-16, 38), W=None, Sl=None, drop=None, nod=2.0, roll=3.0, way='f', laps=1, over=None, ease=None):
        """way : f avant, b arrière (marche avant lue à rebours), l / r pas chassés vers sa gauche / sa droite.
        laps : nombre de foulées du clip ; over(c, k) : geste du buste et des bras posé par-dessus, k de 0 à 1."""
        lean = s.lean if lean is None else lean
        side = {'l': 1, 'r': -1}.get(way, 0)
        W, Sl = W or s.W, Sl or s.S
        J, H = s.p.k.j, s.H
        x0 = J['an_l'][0]
        # Demi-écart des pieds : sous les hanches en marche, assez large de côté pour ne jamais se croiser.
        wd = min(v * T / 4 + .03 * H, .118 * H) if side else x0 * width
        sway = min(sway, .45 * wd / H)
        ease = .012 if ease is None and not run else ease
        base_z = -(s.cr if drop is None else drop) * H * (.6 if run else 0)

        def legs(ph, c):
            for n, o, sx in (('l', 0.0, 1), ('r', .5, -1)):
                d = duty - (limp if n == 'r' else -limp)
                u = (ph + o) % 1
                p, a = step(u, v, T, d, lift * (1 - limp * 2 * (n == 'r')), *pitch)
                fly = math.sin(math.pi * (u - d) / (1 - d)) if u > d else 0
                if side:
                    p = A([-p[1] * side, s.feet[0 if n == 'l' else 1][1] * H * .30, p[2]])
                c['foot_' + n] = p + A([sx * (wd - x0 + .010 * H * fly * (not side)), 0, 0])
                c['fr_' + n] = A([a, 0, sx * 2], float)

        def pelvis(ph, c):
            a = ph * tau
            mid = duty / 2 * tau  # milieu d'appui gauche
            ph2 = 2 * (a - mid)
            c['hip'] = A([sway * H * math.cos(a - mid), 0, base_z])
            # Le bassin avance du côté de la jambe qui avance ; les épaules font l'inverse.
            tw = 0 if side else -twist
            c['hipr'] = A([lean * .45 + nod * .6 * math.sin(ph2), roll * math.cos(a - mid) * -1, tw * math.cos(a) + side * 12])
            return a, mid, ph2, tw

        # Marche : la jambe d'appui se tend et porte le bassin, qui passe par-dessus le pied comme un pendule renversé.
        n_, zz = 72, None
        if not run:
            L = [np.linalg.norm(J['kn_l'] - J['hip_l']) + np.linalg.norm(J['an_l'] - J['kn_l'])][0]
            zz = np.empty(n_)
            for i in range(n_):
                c = {}
                legs(i / n_, c)
                pelvis(i / n_, c)
                zz[i] = min(s.p.reach(c, n, L * (.988 if c['foot_' + n][2] < .001 else .992)) for n in 'lr')
            zz = np.minimum(zz, 0)
            w = max(2, n_ // 18)
            lo = np.min([np.roll(zz, k) for k in range(-w, w + 1)], 0)
            zz = np.mean([np.roll(lo, k) for k in range(-w, w + 1)], 0) - max(0, s.cr - .02) * .35 * H

        def f(t):
            ph = (1 - t / T) % 1 if way == 'b' else t / T % 1
            c = s.base()
            if ease is not None:   # jambe d'appui presque tendue : le pied reste au sol
                c['ease'] = A([ease])
            c['wp'], c['wq'] = A(W[0], float), m2q(basis(W[1], W[2]))
            c['sp'], c['sq'] = A(Sl[0], float), m2q(basis(Sl[1], Sl[2]))
            c['marche'] = A([1.])
            legs(ph, c)
            a, mid, ph2, tw = pelvis(ph, c)
            if run:
                c['hip'][2] -= bob * H * math.cos(ph2)
            else:
                q = ph * n_
                c['hip'][2] = zz[int(q) % n_] * (1 - q % 1) + zz[(int(q) + 1) % n_] * (q % 1)
            c['hip'][2] -= limp * .10 * H * max(0, math.cos(a - mid - math.pi)) * bool(run)
            c['spine'] = A([lean * .35, roll * .7 * math.cos(a - mid), -tw * .8 * math.cos(a) - side * 6])
            c['chest'] = A([lean * .4 - nod * math.sin(ph2 - .4), roll * .5 * math.cos(a - mid - .3), -tw * 1.1 * math.cos(a - .15) - side * 6])
            c['head'] = A([s.hx - lean * .9 + nod * .8 * math.sin(ph2 - .8), -roll * .3 * math.cos(a - mid - .5), tw * .85 * math.cos(a - .1)])
            sw = math.cos(a - .25)
            c['wp'] = c['wp'] + A([0, arm * H * -sw * 1.0, arm * .35 * H * abs(sw) + .012 * H * math.sin(ph2 - .9)])
            c['sp'] = c['sp'] + A([0, arm * H * sw * 1.0, arm * .35 * H * abs(sw) + .012 * H * math.sin(ph2 - .9)])
            if over:
                over(c, t / T / laps)
            return s.p(c)
        return T * laps, f, laps == 1

    def around(s, out, back, side, lift=.07, **kw):
        """Pas arrière et pas chassés : (vitesse, période) de chacun."""
        kw = {'bob': .008, 'roll': 1.5, 'nod': 1.0, **kw}
        out['Back'] = s.gait(*back, .66, lift, pitch=(-6, 26), sway=.012, twist=4, way='b', **kw)
        for n, w in (('Side_L', 'l'), ('Side_R', 'r')):
            out[n] = s.gait(side[0], side[1] * .75, .64, lift, pitch=(0, 12), sway=.006, twist=0, way=w, **kw)

    def keyed(s, dur, ks, loop=False, noise=0.0):
        """ks : {canal: [(t01, valeur ou décalage)]}. Les canaux absolus (w, s) remplacent, les autres s'ajoutent au repos."""
        ch = {}
        for c, v in ks.items():
            ch[c] = [(k[0] * dur, *k[1:]) for k in v]
        C = Channels(ch, dur if loop else None)

        def f(t):
            v0 = C(t)
            l0 = s.lean
            if 'lk' in v0:
                s.lean = l0 * float(v0.pop('lk')[0])
            c = s.base()
            s.lean = l0
            for k, v in v0.items():
                if k in ('wp', 'wq', 'sp', 'sq', 'lh', 'slide'):
                    c[k] = v
                elif k in ('hip', 'foot_l', 'foot_r'):
                    c[k] = c[k] + v * s.H
                elif k.startswith('el_') or k not in c:
                    c[k] = v
                else:
                    c[k] = c[k] + v
            if noise:
                c['chest'] = c['chest'] + noise * A([math.sin(t * 41), math.sin(t * 37 + 1), math.sin(t * 33 + 2)])
            return s.p(c)
        return dur, f, loop

    # Décalages d'arme autour du repos.
    def dw(s, base, dp=(0, 0, 0), e=(0, 0, 0)):
        Rm = rx(e)
        return (A(base[0], float) + A(dp, float) * s.H, Rm @ unit(base[1]), Rm @ unit(base[2]))

    def hit(s, dur=.5):
        W, S, d = s.W, s.S, s.dw
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (.18, (.012, .045, -.02)), (.5, (.01, .03, -.012)), (1, (0, 0, 0), True)],
            'hipr': [(0, (0, 0, 0)), (.2, (-7, 0, 8)), (1, (0, 0, 0), True)],
            'spine': [(0, (0, 0, 0)), (.2, (-12, 4, 8)), (.55, (5, 0, -2)), (1, (0, 0, 0), True)],
            'chest': [(0, (0, 0, 0)), (.16, (-17, 6, 14)), (.55, (7, -1, -3)), (1, (0, 0, 0), True)],
            'head': [(0, (0, 0, 0)), (.14, (14, 0, -6)), (.32, (-24, 8, 16)), (.65, (8, 0, -4)), (1, (0, 0, 0), True)],
            'w': [(0, W), (.22, d(W, (-.03, .03, .05), (-14, 0, 12))), (.6, d(W, (0, -.01, -.02), (5, 0, -3))), (1, W, True)],
            's': [(0, S), (.22, d(S, (.05, -.02, .07), (-16, 0, -14))), (.6, d(S, (0, 0, -.02))), (1, S, True)],
            'foot_r': [(0, (0, 0, 0)), (.12, (0, .02, .03)), (.28, (0, .07, 0), True), (.6, (0, .07, 0), True), (.8, (0, .03, .025)), (1, (0, 0, 0), True)],
        })

    def stagger(s, dur=1.5):
        W, S, d = s.W, s.S, s.dw
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (.10, (-.03, .06, -.03)), (.26, (-.05, .10, -.07)), (.45, (.03, .07, -.05)), (.65, (-.02, .05, -.04)), (1, (0, 0, 0), True)],
            'hipr': [(0, (0, 0, 0)), (.12, (-10, 0, -14)), (.35, (4, 6, -6)), (.55, (2, -5, 5)), (1, (0, 0, 0), True)],
            'spine': [(0, (0, 0, 0)), (.12, (-16, -6, -12)), (.34, (10, 5, -4)), (.55, (14, -5, 6)), (.75, (8, 2, 0)), (1, (0, 0, 0), True)],
            'chest': [(0, (0, 0, 0)), (.10, (-20, -8, -20)), (.36, (12, 6, -6)), (.58, (16, -7, 8)), (.78, (6, 3, 0)), (1, (0, 0, 0), True)],
            'head': [(0, (0, 0, 0)), (.08, (10, 0, 8)), (.18, (-24, -8, -16)), (.4, (18, 12, 8)), (.58, (14, -14, -10)), (.75, (12, 8, 6)), (1, (0, 0, 0), True)],
            'w': [(0, W), (.13, d(W, (-.10, .08, .13), (-30, 10, 34))), (.4, d(W, (-.05, .0, -.06), (14, 0, 12))), (.65, d(W, (-.02, 0, -.08), (18, 0, 4))), (1, W, True)],
            's': [(0, S), (.13, d(S, (.13, -.04, .20), (-34, 0, -30))), (.4, d(S, (.08, .02, .05), (0, 0, -12))), (.65, d(S, (.04, 0, -.02))), (1, S, True)],
            'foot_r': [(0, (0, 0, 0)), (.06, (-.01, .04, .04)), (.14, (-.03, .13, 0), True), (.7, (-.03, .13, 0), True), (.80, (-.01, .06, .04)), (.92, (0, 0, 0), True)],
            'foot_l': [(0, (0, 0, 0)), (.18, (0, 0, 0), True), (.25, (.03, .07, .04)), (.33, (.05, .13, 0), True), (.55, (.05, .13, 0), True), (.63, (.02, .05, .04)), (.72, (0, 0, 0), True)],
            'fr_r': [(0, (0, 0, 0)), (.14, (0, 0, -8)), (.9, (0, 0, 0))],
        })

    def death_back(s, dur=1.7, gras=0.0):
        """Genoux qui lâchent, chute sur le dos, rebond, relâchement."""
        W, S = s.W, s.S
        h = s.H
        J = s.p.k.j
        v, b = J['neck'] - J['chest'], J['chest'] - J['hips']
        hu, hb = (math.degrees(math.atan2(-q[1], q[2])) for q in (v, b))  # dos voûté : on le déroule au sol
        s1, s2 = -1 - hb, -3 - (hu - hb) - 3
        c = s.p.k.j['chest'] / h
        z = -(s.p.k.j['hips'][2] / h)
        lie = z + .075 + gras
        cr = s.cr
        gw = (A([-.36, .055, c[2] + .06]) * h, (-.86, .04, .5), (.5, 0, .86))
        gs = (A([.38, .055, c[2] + .0]) * h, (.25, -.35, .9), (.9, .1, -.25))
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (.10, (.01, .05, -.01)), (.30, (.02, .10, -.15)), (.46, (.03, .19, lie + .10)), (.54, (.03, .22, lie + cr)), (.62, (.03, .23, lie + cr + .012)), (.72, (.03, .23, lie + cr), True), (1, (.03, .23, lie + cr), True)],
            'hipr': [(0, (0, 0, 0)), (.10, (-8, 0, 10)), (.30, (-14, 3, 14)), (.5, (-62, 6, 12)), (.58, (-84, 6, 12), True), (1, (-84, 6, 12), True)],
            'spine': [(0, (0, 0, 0)), (.10, (-14, 5, 8)), (.30, (8, 4, 6)), (.5, (16, 2, 2)), (.62, (s1 - 3, 3, 2)), (.72, (s1, 3, 2), True), (1, (s1, 3, 2), True)],
            'chest': [(0, (0, 0, 0)), (.08, (-20, 6, 16)), (.30, (10, 6, 8)), (.5, (16, 3, 2)), (.64, (s2 - 4, 3, 2)), (.74, (s2, 3, 2), True), (1, (s2, 3, 2), True)],
            'head': [(0, (0, 0, 0)), (.07, (12, 0, -8)), (.18, (-26, 8, 14)), (.35, (18, 10, 8)), (.52, (30, 6, 6)), (.63, (-8, 10, 24)), (.72, (4, 12, 34)), (.82, (0, 12, 38), True), (1, (0, 12, 38), True)],
            'w': [(0, W), (.14, s.dw(W, (-.05, .03, .10), (-24, 0, 20))), (.36, s.dw(W, (-.08, 0, -.02), (0, 0, 30))), (.58, gw), (.66, (gw[0] + A([0, -.02, 0]) * h, gw[1], gw[2])), (.74, gw, True), (1, gw, True)],
            's': [(0, S), (.14, s.dw(S, (.08, -.05, .14), (-24, 0, -24))), (.36, s.dw(S, (.12, -.05, .04), (0, 0, -20))), (.6, gs), (.67, (gs[0] + A([0, -.03, 0]) * h, gs[1], gs[2])), (.76, gs, True), (1, gs, True)],
            'lk': [(0, (1,)), (.2, (1,)), (.55, (0,)), (1, (0,))],
            'lh': [(0, (1,)), (.16, (.9,)), (.32, (0,)), (1, (0,))],
            'foot_l': [(0, (0, 0, 0)), (.36, (0, 0, 0), True), (.56, (.03, -.09, .03)), (.68, (.04, -.12, 0), True), (1, (.04, -.12, 0), True)],
            'foot_r': [(0, (0, 0, 0)), (.08, (0, .05, .03)), (.16, (-.01, .09, 0), True), (.38, (-.01, .09, 0), True), (.58, (-.05, -.25, .05)), (.70, (-.07, -.40, 0), True), (1, (-.07, -.40, 0), True)],
            'fr_l': [(0, (0, 0, 0)), (.4, (0, 0, 0)), (.7, (0, 0, 16)), (1, (0, 0, 16))],
            'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.60, (-20, 0, -20)), (.72, (-38, 0, -30)), (1, (-38, 0, -30))],
        })

    def death_side(s, dur=1.6, gras=0.0, seed=0):
        """Coup de flanc : le buste vrille, l'appui se dérobe, chute sur le flanc gauche, la tête suit en dernier."""
        W, S, h, J = s.W, s.S, s.H, s.p.k.j
        z = -(J['hips'][2] / h)
        lie = z + .095 + gras + s.cr
        c = J['chest'][2] / h
        gw = (A([-.06, -.42, c + .02]) * h, (.30, -.55, .75), (-.35, -.75, -.40))
        gs = (A([.30, -.34, c + .10]) * h, (.10, -.35, .90), (.55, -.75, -.20))
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (.10, (.03, .02, -.015)), (.26, (.09, .03, -.08)), (.42, (.17, .04, lie * .62)), (.52, (.22, .05, lie)), (.58, (.225, .05, lie + .014)), (.66, (.23, .05, lie), True), (1, (.23, .05, lie), True)],
            'hipr': [(0, (0, 0, 0)), (.10, (-3, 6, 16)), (.26, (2, 22, 24)), (.42, (2, 56, 20)), (.53, (-2, 80, 16)), (.62, (-4, 75, 16)), (.72, (-4, 77, 16), True), (1, (-4, 77, 16), True)],
            'spine': [(0, (0, 0, 0)), (.09, (-6, 10, 16)), (.28, (10, 4, 10)), (.46, (12, -10, 4)), (.60, (6, 1, 4)), (.72, (7, -1, 4), True), (1, (7, -1, 4), True)],
            'chest': [(0, (0, 0, 0)), (.08, (-8, 14, 24)), (.28, (12, 4, 14)), (.46, (14, -14, 4)), (.60, (8, 2, 2)), (.72, (9, 0, 2), True), (1, (9, 0, 2), True)],
            'head': [(0, (0, 0, 0)), (.06, (4, -12, -14)), (.17, (-6, 22, 30)), (.36, (16, -14, 10)), (.50, (10, -30, 0)), (.60, (6, 22, 4)), (.70, (12, 14, 8)), (.80, (12, 16, 8), True), (1, (12, 16, 8), True)],
            'w': [(0, W), (.12, s.dw(W, (.02, -.02, .08), (-10, 0, 26))), (.34, s.dw(W, (.05, -.06, .04), (6, 0, 34))), (.56, gw), (.66, (gw[0] + A([.01, -.02, -.01]) * h, gw[1], gw[2])), (.76, gw, True), (1, gw, True)],
            's': [(0, S), (.12, s.dw(S, (.08, .02, .10), (-10, 0, 20))), (.34, s.dw(S, (.10, -.04, .08), (0, 0, -10))), (.54, gs), (.66, gs, True), (1, gs, True)],
            'lk': [(0, (1,)), (.3, (1,)), (.6, (.4,)), (1, (.4,))],
            'lh': [(0, (1,)), (.12, (.8,)), (.26, (0,)), (1, (0,))],
            'foot_l': [(0, (0, 0, 0)), (.40, (0, 0, 0), True), (.62, (-.03, -.05, .022)), (.72, (-.03, -.05, .022), True), (1, (-.03, -.05, .022), True)],
            'foot_r': [(0, (0, 0, 0)), (.12, (0, 0, 0), True), (.22, (.07, -.02, .05)), (.32, (.13, -.05, 0), True), (.44, (.13, -.05, .01)), (.58, (-.02, -.17, .06)), (.68, (-.03, -.20, .030), True), (1, (-.03, -.20, .030), True)],
            'fr_l': [(0, (0, 0, 0)), (.24, (0, 0, 0)), (.40, (0, 24, 6)), (.60, (10, 72, 14)), (1, (10, 72, 14))],
            'fr_r': [(0, (0, 0, 0)), (.18, (14, 0, 0)), (.32, (0, 0, 14)), (.44, (12, 20, 14)), (.62, (16, 66, 10)), (1, (16, 66, 10))],
        })

    def world(s, w):
        """Pose de main du repère du buste, telle qu'elle est au repos, en repère du monde."""
        M = s.p(s.base())['chest']
        return (M[:3, :3] @ A(w[0], float) + M[:3, 3], M[:3, :3] @ A(w[1], float), M[:3, :3] @ A(w[2], float))

    def planted(s, dur, ks, loop=False):
        """Comme keyed, mais les mains sont données en repère du monde : l'arme reste plantée quand le corps tombe."""
        d, g, lp = s.keyed(dur, ks, loop)

        def f(t):
            old, s.p.space = s.p.space, 'world'
            try:
                return g(t)
            finally:
                s.p.space = old
        return d, f, lp

    def knees(s, sit=0.0, a=.14, b=.36):
        """Clés du bassin et des pieds : les genoux touchent terre l'un après l'autre entre a et b. sit : assise sur les talons."""
        J, h = s.p.k.j, s.H
        k = -(J['hips'][2] / h) + J['kn_l'][2] / h * .81 + s.cr
        m = (a + b) / 2
        return {
            'hip': [(0, (0, 0, 0)), (a * .7, (0, .04, -.02)), (b - .05, (.01, -.01, k + .05)), (b, (.01, -.02, k)), (b + .05, (.01, -.01, k + .012)), (b + .16, (.01, .03 * bool(sit), k - sit), True)],
            'foot_l': [(0, (0, 0, 0)), (a, (0, 0, 0), True), (m, (0, .15, .05)), (b, (.01, .30, 0), True)],
            'foot_r': [(0, (0, 0, 0)), (a * .5, (0, .06, .04)), (a, (0, .10, 0), True), (m, (0, .11, .01)), (b, (0, .15, .03)), (b + .06, (0, .18, 0), True)],
            'fr_l': [(0, (0, 0, 0)), (a, (0, 0, 0)), (b, (74, 0, 0), True)],
            'fr_r': [(0, (0, 0, 0)), (a + .04, (0, 0, 0)), (b + .06, (74, 0, 0), True)],
        }

    def rally(s, v, T, n=2, up=None, left=None, back=16, **kw):
        """Entrée d'élite : en pleine course, il se redresse, bombe le torse, lève l'arme et la rabat."""
        qw = lambda w: m2q(basis(w[1], w[2]))
        def mix(c, ch, w, e):
            a, b = c[ch + 'q'], qw(w)
            b = b if a @ b > 0 else -b
            c[ch + 'p'], c[ch + 'q'] = c[ch + 'p'] * (1 - e) + A(w[0], float) * e, a * (1 - e) + b * e

        def over(c, k):
            e = sm(k / .34) * (1 - sm((k - .66) / .34))
            sh = math.sin(k * tau * 7) * e
            c['hipr'] = c['hipr'] - A([back * .25, 0, 0]) * e
            c['spine'] = c['spine'] - A([back * .5, 0, 0]) * e
            c['chest'] = c['chest'] - A([back * .8, 0, 0]) * e
            c['head'] = c['head'] + A([back * .1, 0, 3 * sh]) * e
            if up:
                mix(c, 'w', up, sm(k / .30) * (1 - sm((k - .62) / .38)))
            if left:
                mix(c, 's', left, sm(k / .34) * (1 - sm((k - .64) / .36)))
        return s.gait(v, T, laps=n, over=over, **kw)

    def death_front(s, dur=2.2, gras=.055):
        """Lourd : un genou, deux genoux, puis chute de face."""
        W, S, h = s.W, s.S, s.H
        J = s.p.k.j
        z = -(J['hips'][2] / h)
        cr = s.cr
        kneel = z + J['kn_l'][2] / h * .98
        c = J['chest'] / h
        gw = (A([-.30, -.30, c[2] + .12]) * h, (-.5, -.2, .85), (-.3, -.9, 0))
        gs = (A([.30, -.12, c[2] + .30]) * h, (-.6, -.2, .75), (.3, -.5, .7))
        fb = lambda x: (x, .30, .0)
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (.10, (0, .04, -.02)), (.30, (.01, -.02, kneel + cr + .06)), (.36, (.01, -.03, kneel + cr)), (.42, (.01, -.03, kneel + cr + .012)), (.52, (.01, -.04, kneel + cr)), (.66, (.02, -.12, z + .16 + gras + cr)), (.74, (.02, -.14, z + .095 + gras + cr)), (.80, (.02, -.14, z + .105 + gras + cr)), (.86, (.02, -.14, z + .095 + gras + cr), True), (1, (.02, -.14, z + .095 + gras + cr), True)],
            'hipr': [(0, (0, 0, 0)), (.10, (-8, 0, 8)), (.34, (4, 0, 0)), (.52, (12, 3, -3)), (.66, (56, 4, -4)), (.75, (78, 3, -4)), (.85, (75, 3, -4), True), (1, (75, 3, -4), True)],
            'spine': [(0, (0, 0, 0)), (.10, (-12, 0, 8)), (.36, (14, 4, 0)), (.50, (4, -4, 0)), (.66, (4, 0, 0)), (.78, (0, 2, 0)), (1, (0, 2, 0))],
            'chest': [(0, (0, 0, 0)), (.08, (-18, 0, 12)), (.36, (18, 6, 0)), (.50, (6, -6, 0)), (.66, (-4, 0, 0)), (.76, (4, 2, 0)), (.86, (0, 2, 0)), (1, (0, 2, 0))],
            'head': [(0, (0, 0, 0)), (.08, (12, 0, 0)), (.18, (-20, 0, 8)), (.37, (26, 8, 4)), (.50, (14, -8, 0)), (.66, (-14, 0, 10)), (.77, (6, 6, 34)), (.88, (0, 6, 40)), (1, (0, 6, 40))],
            'w': [(0, W), (.12, s.dw(W, (-.06, .02, .08), (-20, 0, 20))), (.36, s.dw(W, (-.08, -.04, -.05), (10, 0, 14))), (.52, s.dw(W, (-.09, -.05, -.03), (6, 0, 16))), (.72, gw), (.85, gw, True), (1, gw, True)],
            's': [(0, S), (.12, s.dw(S, (.08, -.04, .12), (-20, 0, -20))), (.36, s.dw(S, (.07, -.02, -.06))), (.52, s.dw(S, (.05, -.08, .0))), (.72, gs), (.85, gs, True), (1, gs, True)],
            'lk': [(0, (1,)), (.5, (1,)), (.75, (0,)), (1, (0,))],
            'lh': [(0, (1,)), (.14, (.8,)), (.30, (0,)), (1, (0,))],
            'foot_l': [(0, (0, 0, 0)), (.12, (0, 0, 0), True), (.24, (0, .15, .05)), (.35, fb(.01), True), (.55, fb(.01), True), (.74, (.03, .30, .0)), (1, (.03, .30, 0))],
            'foot_r': [(0, (0, 0, 0)), (.06, (0, .06, .04)), (.14, (0, .10, 0), True), (.22, (0, .10, 0), True), (.34, (0, .15, .03)), (.42, (0, .18, 0), True), (.55, (0, .18, 0), True), (.74, (-.04, .24, .0)), (1, (-.04, .24, 0))],
            'fr_l': [(0, (0, 0, 0)), (.14, (0, 0, 0)), (.34, (74, 0, 0)), (.55, (74, 0, 0)), (.76, (84, 0, 10)), (1, (84, 0, 10))],
            'fr_r': [(0, (0, 0, 0)), (.18, (0, 0, 0)), (.40, (74, 0, 0)), (.55, (74, 0, 0)), (.76, (84, 0, -14)), (1, (84, 0, -14))],
        })


def write_all(arm, skel, clips):
    for n, (d, f, l) in clips.items():
        write_clip(arm, skel, n, d, f, l)
