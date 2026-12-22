"""Lames : acier poli dont le fil est affûté (attribut 'fil' 0..1 par sommet)."""
from .nodes import G
from .mats import _scratches, _blood


def blade(name='lame', base=(0.40, 0.41, 0.42), rough=0.24, stain=0.35, rust=0.2, blood=0.0, axis='z', temper=0.6):
    g = G(name)
    ax = {'z': (g.x, g.z), 'x': (g.z, g.x)}[axis]
    s, t = ax[0] + g.y * 0.6, ax[1]
    fil = g.attr('fil')
    grind = g.noise(1400, 2, vec=g.vec(s, t * 0.012))
    band = g.noise(260, 3, 0.6, vec=g.vec(s, t * 0.02))
    cross = g.noise(900, 2, vec=g.vec(s * 0.05 + t * 0.06, t))
    n1, n2, n3 = g.noise(18, 6, 0.62), g.noise(80, 5, 0.62), g.noise(420, 3)
    wave = (g.noise(26, 3, vec=g.vec(t, 0.0)) - 0.5) * 0.30
    hamon = (fil + wave).step(0.45, 0.62) * temper
    st = (n1 * 0.65 + n2 * 0.35).step(0.70 - stain * 0.2, 0.90 - stain * 0.15)
    pat = g.mix((0.17, 0.165, 0.17), (0.20, 0.155, 0.12), n2.step(0.4, 0.6))
    col = g.mix(base, tuple(c * 0.66 for c in base), band * 0.7 + (1 - hamon) * 0.25)
    col = g.mix(col, pat, st * 0.5)
    e = fil.step(0.80, 0.97)
    col = g.mix(col, (0.66, 0.67, 0.67), e * (cross * 0.4 + 0.55))
    scr = _scratches(g, 2)
    col = g.mix(col, (0.60, 0.60, 0.59), scr * 0.45)
    rr = (n2 * 0.6 + n1 * 0.5 + (1 - g.ao(0.012)) * 0.12).step(0.80 - rust * 0.3, 0.92 - rust * 0.25) * (1 - e * 0.7) * min(rust * 3, 1)
    col = g.mix(col, g.mix((0.075, 0.028, 0.013), (0.20, 0.080, 0.028), n3), rr * 0.8)
    r = grind * 0.14 + band * 0.10 + rough - 0.12 + st * 0.18 + rr * 0.45 - e * 0.05
    met = 1 - rr * 0.75
    col, r, b = _blood(g, col, r, blood)
    if blood:
        met = met * (1 - b)
    h = grind * 0.00004 + cross * e * 0.00003 - scr * 0.00010 + n1 * 0.00022 - rr * n2 * 0.0004 - st * n3 * 0.00005
    return g.finish(col, r, met, h, bevel=0, ao=0.03)
