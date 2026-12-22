"""Clips des villageois : souffle, clignements, parole, gestes. Tout est périodique."""
import math
import numpy as np
from .anim import Channels
from .clips import tau

A = np.array


def speech(T, seed=0, amp=9.0):
    """Clés de mâchoire : phrases séparées par des silences."""
    rg = np.random.default_rng(seed)
    ks, t = [(0, (0,))], .12
    while t < T - .5:
        for _ in range(rg.integers(4, 8)):
            if t > T - .45:
                break
            ks += [(t, (amp * rg.uniform(.45, 1.0),)), (t + .085, (amp * rg.uniform(.05, .30),))]
            t += rg.uniform(.15, .23)
        ks += [(t, (0,)), (t + .1, (0,))]
        t += rg.uniform(.25, .45)
    return [(min(q[0], T - .05), q[1]) for q in ks if q[0] < T - .05]


def act(m, T, keys=None, breath=1.0, blinks=(1.1,), jaw=None, sway=1.0, look=5.0):
    """keys : {canal: [(t en s, valeur[, True])]} ; 'w' et 's' absolus, le reste s'ajoute au repos."""
    ks = dict(keys or {})
    lid = [(0, (0,))]
    for b in blinks:
        lid += [(b, (0,), True), (b + .07, (1,), True), (b + .11, (1,), True), (b + .22, (0,), True)]
    ks['lid'] = lid
    ks['jaw'] = jaw or [(0, (0,))]
    C = Channels(ks, T)
    H = m.H

    def f(t):
        a = t / T * tau
        c = m.base()
        b = math.sin(a * 2)
        c['hip'] = c['hip'] + A([.010 * sway * math.sin(a), 0, -.003 * b * breath]) * H
        c['hipr'] = c['hipr'] + A([0, 1.5 * sway * math.sin(a), 1.2 * sway * math.sin(a + .5)])
        c['spine'] = c['spine'] + A([.6 * b * breath, -1.1 * sway * math.sin(a), 0])
        c['chest'] = c['chest'] + A([-1.4 * b * breath, -.8 * sway * math.sin(a - .3), 1.2 * math.sin(a + 1.2)])
        c['head'] = c['head'] + A([1.2 * math.sin(a * 2 - 1), 1.8 * math.sin(a + 2), look * math.sin(a - .8) + look * .35 * math.sin(3 * a)])
        lift = A([0, 0, .006 * math.sin(a * 2 - .8) * breath]) * H
        for k, v in C(t).items():
            if k in ('wp', 'wq', 'sp', 'sq', 'lh', 'jaw', 'lid'):
                c[k] = v
            elif k in ('hip', 'foot_l', 'foot_r'):
                c[k] = c[k] + v * H
            else:
                c[k] = c.get(k, 0) + v
        c['wp'], c['sp'] = c['wp'] + lift, c['sp'] + lift
        return m.p(c)
    return T, f, True


def at(base, dp=(0, 0, 0), y=None, x=None):
    """Variante d'une pose de main."""
    return (A(base[0], float) + A(dp, float), y or base[1], x or base[2])
