"""Matières organiques et divers : peau, poil, œil, cire, corde, braise, cuir de bête."""
from .nodes import G
from .mats import _soot, _mud, _blood


def skin(name='peau', base=(0.42, 0.235, 0.165), age=0.3, dirt=0.3, red=0.5, stubble=0.0, stubble_col=(0.06, 0.045, 0.035), pallor=0.0, scars=0.0, blood=0.0):
    """Peau. Attributs de sommet lus : lips, blush, brow, beard, socket (0..1)."""
    g = G(name)
    n1, n2, n3 = g.noise(14, 5, 0.6), g.noise(70, 5, 0.62), g.noise(420, 3, 0.6)
    pores = g.voro(620, vec=g.warp(g.P, 0.002, 120))
    wr = g.voro(130, 'DISTANCE_TO_EDGE', g.scale(g.warp(g.P, 0.006, 40), (0.6, 0.6, 1.3)))
    col = g.mix(tuple(c * 0.80 for c in base), tuple(min(c * 1.15, 1) for c in base), n1.step(0.3, 0.7))
    rc = (base[0] * 1.0, base[1] * 0.52, base[2] * 0.48)
    blush = (g.attr('blush') * 1.1 + n1.step(0.45, 0.8) * 0.12) * red
    col = g.mix(col, rc, blush)
    if pallor:
        col = g.mix(col, (0.36, 0.33, 0.29), pallor)
        vein = g.noise(26, 3, 0.5, 2.5).step(0.53, 0.5) * g.noise(26, 3, 0.5, 2.5).step(0.46, 0.49)
        col = g.mix(col, (0.10, 0.085, 0.12), vein * pallor * 0.8)
    col = g.mix(col, tuple(c * 0.45 for c in base), n3.step(0.63, 0.72) * n2.step(0.5, 0.65) * 0.5 * (0.08 + age * 0.9))
    col = g.mix(col, (base[0] * 0.62, base[1] * 0.42, base[2] * 0.45), g.attr('socket') * (0.35 + age * 0.4))
    lips = g.attr('lips')
    col = g.mix(col, (base[0] * 0.72, base[1] * 0.40, base[2] * 0.40), lips * 0.85)
    if stubble:
        s = g.voro(900).step(0.30, 0.12) * 0.75 + 0.25
        col = g.mix(col, stubble_col, g.attr('beard') * s * stubble)
    hair = g.noise(330, 2, vec=g.scale(g.P, (0.35, 1, 1))).step(0.40, 0.6)
    col = g.mix(col, stubble_col, g.attr('brow') * (0.35 + hair * 0.65))
    col = g.mix(col, (0.035, 0.010, 0.009), g.attr('gap').step(0.30, 0.75) * 0.95)
    r = n2 * 0.2 + 0.44 - lips * 0.12
    col = g.mulc(col, g.grey(g.ao(0.015) * 0.45 + 0.55))
    col, r = _soot(g, col, r, dirt, 0.03)
    sc = 0.0
    if scars:
        sc = g.noise(9, 2, 0.4, 0.8).step(0.505, 0.5) * g.noise(9, 2, 0.4, 0.8).step(0.485, 0.49) * scars
        col = g.mix(col, (0.30, 0.12, 0.10), sc)
    col, r, _ = _blood(g, col, r, blood)
    h = pores * 0.00035 + wr.step(0.0, 0.08) * 0.0005 * (0.12 + age * 1.2) + n2 * 0.0008 * (0.25 + age * 0.75) + sc * 0.0008 + n1 * 0.001 * age
    return g.finish(col, r, 0.0, h, bevel=0, ao=0.06)


def hair(name='poil', base=(0.09, 0.06, 0.04), grey=0.0, freq=900.0, rough=0.62):
    """Mèches : stries le long de duv.v."""
    g = G(name)
    q = g.warp(g.D, 0.012, 14)
    u, v, _ = g.xyz(q)
    s = g.noise(freq, 2, 0.6, vec=g.vec(u, v * 0.03))
    s2 = g.noise(freq * 0.18, 3, 0.6, vec=g.vec(u, v * 0.05))
    k = s * 0.55 + s2 * 0.45
    col = g.mix(tuple(c * 0.28 for c in base), tuple(min(c * 1.7, 1) for c in base), k.step(0.36, 0.66))
    if grey:
        col = g.mix(col, g.scale(g.vec(0.42, 0.40, 0.37), 1.0), g.noise(freq * 0.5, 2, vec=g.vec(u, v * 0.02)).step(0.62 - grey * 0.35, 0.72 - grey * 0.3) * 0.9)
    col = g.mulc(col, g.grey(g.ao(0.03) * 0.6 + 0.4))
    return g.finish(col, k * -0.2 + rough + 0.1, 0.0, s * 0.0010 + s2 * 0.0045, bevel=0)


def fur(name='pelage', base=(0.085, 0.066, 0.05), skin_c=(0.25, 0.15, 0.12), mange=0.5, mud=0.6):
    """Poil ras et croûté, plaques de peau nue."""
    g = G(name)
    q = g.warp(g.scale(g.P, (1, 0.28, 1)), 0.02, 14)
    s, s2 = g.noise(330, 3, 0.62, vec=q), g.noise(60, 4, 0.6, vec=q)
    n1, n2 = g.noise(5.5, 5, 0.6), g.noise(40, 4)
    bare = n1.step(0.66 - mange * 0.12, 0.72 - mange * 0.12)
    col = g.mix(tuple(c * 0.25 for c in base), tuple(c * 1.7 for c in base), (s * 0.6 + s2 * 0.4).step(0.35, 0.66))
    wr = g.voro(75, 'DISTANCE_TO_EDGE', g.warp(g.P, 0.02, 25))
    sk = g.mix(skin_c, tuple(c * 0.5 for c in skin_c), n2.step(0.4, 0.7).max(wr.step(0.05, 0.0)))
    col = g.mix(col, sk, bare)
    r = g.lerp(0.78 + 0.0 * s, 0.52, bare)
    col, r = _soot(g, col, r, 0.4)
    col, r = _mud(g, col, r, mud, 0.0, 0.35)
    h = g.lerp(s * 0.0022 + s2 * 0.006, wr.step(0, 0.12) * 0.0016 + n2 * 0.001, bare)
    return g.finish(col, r, 0.0, h, bevel=0)


def eye(name='oeil', iris=(0.10, 0.16, 0.13), r=0.012):
    """Œil : duv = angle polaire au regard (u, en radians)."""
    g = G(name)
    a = g.u
    n = g.noise(700, 2)
    col = g.mix((0.46, 0.41, 0.365), (0.40, 0.19, 0.15), a.step(0.55, 1.4) * n.step(0.35, 0.65) * 0.6)
    ic = g.mix(iris, tuple(min(c * 2.2, 1) for c in iris), n.step(0.4, 0.62) * a.step(0.42, 0.2))
    ic = g.mix(ic, tuple(c * 0.2 for c in iris), a.step(0.42, 0.52))
    col = g.mix(ic, col, a.step(0.50, 0.55))
    col = g.mix((0.003, 0.003, 0.003), col, a.step(0.17, 0.20))
    return g.finish(col, 0.10, 0.0, n * 0.00002, bevel=0, ao=0.02)


def wax(name='cire', base=(0.50, 0.43, 0.30), soot=0.4):
    g = G(name)
    n1, n2 = g.noise(30, 5), g.noise(110, 3)
    col = g.mix(tuple(c * 0.55 for c in base), base, n1.step(0.35, 0.65))
    col, r = _soot(g, col, n2 * 0.2 + 0.36, soot, 0.02)
    return g.finish(col, r, 0.0, n1 * 0.002 + n2 * 0.0006, bevel=0.002)


def rope(name='corde', base=(0.24, 0.17, 0.095), turns=70.0, soot=0.4, mud=0.0):
    """Corde torsadée : duv.u autour (m), duv.v le long."""
    g = G(name)
    t = (g.u * turns * 1.2 + g.v * turns)
    w = ((t * 6.2832).sin() * 0.5 + 0.5) ** 0.6
    f = g.noise(500, 2, vec=g.vec(g.u * 1.2 + g.v, g.v * 0.05))
    n = g.noise(12, 4)
    col = g.mix(tuple(c * 0.25 for c in base), tuple(c * 1.3 for c in base), w * 0.7 + f * 0.4)
    col = g.mulc(col, g.grey(n * 0.8 + 0.55))
    col, r = _soot(g, col, 0.9, soot, 0.02)
    col, r = _mud(g, col, r, mud)
    return g.finish(col, r, 0.0, w * 0.0022 + f * 0.0005, bevel=0)


def horn(name='corne', base=(0.20, 0.15, 0.10), soot=0.3, mud=0.4):
    g = G(name)
    f = g.noise(140, 4, 0.6, vec=g.vec(g.u, g.v * 0.08))
    b = g.noise(30, 3, vec=g.vec(g.u * 0.1, g.v))
    n = g.noise(20, 5)
    col = g.mix(tuple(c * 0.3 for c in base), tuple(min(c * 1.9, 1) for c in base), (f * 0.5 + b * 0.5).step(0.35, 0.65))
    col, r = _soot(g, col, f * 0.3 + 0.35, soot)
    col, r = _mud(g, col, r, mud)
    return g.finish(col, r, 0.0, f * 0.0008 + b * 0.0014 + n * 0.0006, bevel=0.002)


def ember(name='braise', heat=1.0):
    """Charbons : croûte noire, cœur incandescent (sortie émissive)."""
    g = G(name)
    n1, n2 = g.noise(16, 5, 0.6), g.noise(75, 5, 0.65)
    c = g.voro(42, 'DISTANCE_TO_EDGE', g.warp(g.P, 0.02, 30))
    hot = ((1 - c.step(0.0, 0.16)) * 0.75 + (1 - g.ao(0.05)) * 0.9 + n1 * 0.6 - 0.45).step(0.25, 0.95) * heat
    ash = n2.step(0.5, 0.7) * (1 - hot)
    col = g.mix((0.014, 0.012, 0.011), (0.20, 0.19, 0.18), ash * 0.7)
    em = g.mix((0.0, 0.0, 0.0), (0.85, 0.07, 0.006), hot.step(0.05, 0.6))
    em = g.mix(em, (1.0, 0.42, 0.07), hot.step(0.55, 1.0))
    return g.finish(col, 0.9, 0.0, n2 * 0.004 + c.step(0, 0.2) * 0.004, emit=em, bevel=0)


def feather(name='plume', base=(0.30, 0.27, 0.23)):
    g = G(name)
    k = ((g.v + g.u.abs() * 0.8) * 1300).sin() * 0.5 + 0.5
    n = g.noise(60, 3, vec=g.vec(g.u.abs() * 0.3, g.v))
    band = ((g.v * 90).sin()).step(0.2, 0.7)
    col = g.mix(tuple(c * 0.35 for c in base), base, n.step(0.35, 0.6))
    col = g.mix(col, (0.04, 0.03, 0.025), band * 0.7)
    col = g.mix(col, (0.45, 0.40, 0.32), g.u.abs().step(0.0012, 0.0005))
    return g.finish(col, 0.8, 0.0, k * 0.0003, bevel=0)


def linen(name='bande', base=(0.30, 0.25, 0.18), soot=0.6, blood=0.3, mud=0.3, band=0.035):
    """Bandes enroulées : recouvrements obliques en duv.v."""
    g = G(name)
    n0 = g.noise(18, 3)
    t = ((g.v + g.u * 0.18 + n0 * 0.012) / band).fract()
    k = 520 * 3.14159
    w = (g.u * k).sin() * (g.v * k).sin() * 0.5 + 0.5
    n1, n2 = g.noise(9, 5), g.noise(60, 4)
    col = g.mix(tuple(c * 0.45 for c in base), tuple(c * 1.25 for c in base), (n1 * 0.6 + n2 * 0.4).step(0.3, 0.7))
    col = g.mulc(col, g.grey(w * 0.5 + 0.6))
    gap = t.step(0.10, 0.0).max(t.step(0.985, 1.0))
    col = g.mix(col, (0.02, 0.015, 0.01), gap * 0.8)
    col, r = _soot(g, col, 0.92, soot, 0.03)
    col, r, _ = _blood(g, col, r, blood)
    col, r = _mud(g, col, r, mud)
    return g.finish(col, r, 0.0, t * 0.0045 + w * 0.0004 + n2 * 0.0014, bevel=0)


def snow(name='neige'):
    g = G(name)
    n1, n2 = g.noise(20, 5), g.noise(300, 2)
    col = g.mix((0.62, 0.68, 0.76), (0.86, 0.88, 0.90), n1.step(0.3, 0.6))
    return g.finish(col, 0.7 + 0.0 * n1, 0.0, n1 * 0.006 + n2 * 0.0008, bevel=0)
