"""Matières procédurales du jeu. Toutes les longueurs sont en mètres."""
from .nodes import G


def _mud(g, color, rough, amt, z0=0.0, z1=0.45, tint=(0.055, 0.04, 0.028)):
    """Boue et suie remontant depuis le sol."""
    if amt <= 0:
        return color, rough
    f = (g.z + g.noise(9, 4) * 0.35 - 0.17).step(z1, z0) * amt * g.noise(40, 4).step(0.3, 0.6)
    return g.mix(color, tint, f), g.lerp(rough, 0.95, f)


def _soot(g, color, rough, amt, d=0.05):
    if amt <= 0:
        return color, rough
    c = g.ao(d).step(0.95, 0.35) * amt
    n = g.noise(14, 5, 0.65).step(0.42, 0.75) * amt * 0.6
    f = c.max(n)
    return g.mix(color, (0.012, 0.010, 0.009), f), g.lerp(rough, 0.92, f)


def _blood(g, color, rough, amt, z=None):
    if amt <= 0:
        return color, rough, 0.0
    n = g.noise(11, 6, 0.62, 1.2)
    f = n.step(0.69 - amt * 0.2, 0.73 - amt * 0.2)
    if z:
        f = f * g.z.step(*z)
    return g.mix(color, g.mix((0.05, 0.003, 0.002), (0.018, 0.003, 0.002), g.noise(60, 3)), f), g.lerp(rough, 0.32, f), f


def iron(name='fonte', base=(0.105, 0.10, 0.098), rust=0.5, wear=1.0, soot=0.5, mud=0.0, pits=1.0, edge=0.003, blood=0.0, rough=0.52):
    """Fonte brute : grain de moule, piqûres, rouille dans les creux, arêtes polies."""
    g = G(name)
    n1, n2, n3 = g.noise(7, 6, 0.6), g.noise(55, 5, 0.65), g.noise(260, 3, 0.6)
    cast = g.noise(420, 2)
    col = g.mix(g.scale(g.vec(*base), 0.55), g.scale(g.vec(*base), 1.5), n2.step(0.3, 0.72))
    ao = g.ao(0.03)
    rm = ((n1 * 0.55 + n2 * 0.45) + (1 - ao) * 0.35).step(0.70 - rust * 0.34, 0.80 - rust * 0.24)
    rc = g.mix((0.085, 0.030, 0.012), (0.27, 0.105, 0.035), n3.step(0.35, 0.68))
    rc = g.mix(rc, (0.035, 0.016, 0.010), n2.step(0.45, 0.62))
    col = g.mix(col, rc, rm * 0.92)
    r = g.lerp(n2 * 0.25 + (rough - 0.10), 0.88, rm)
    met = g.lerp(1.0, 0.12, rm)
    pit = g.voro(170).step(0.16, 0.05) * n1.step(0.45, 0.62) * pits
    scr = _scratches(g, 1)
    e = (g.edge(edge) * (n2 + 0.25)).step(0.12, 0.5) * wear
    e = e.max(scr * 0.55 * wear)
    col = g.mix(col, (0.44, 0.41, 0.38), e)
    r = g.lerp(r, 0.30, e)
    met = met.max(e)
    col, r = _soot(g, col, r, soot * 0.9)
    col, r, _ = _blood(g, col, r, blood)
    col, r = _mud(g, col, r, mud)
    h = cast * 0.00035 + n2 * 0.0011 + n1 * 0.002 - pit * 0.0012 + rm * n3 * 0.0010 - scr * 0.0002
    return g.finish(col, r, met, h, bevel=edge)


def _scratches(g, seed=0):
    """Rayures fines orientées au hasard, en espace duv."""
    out = None
    for i, (a, b) in enumerate(((1, 0.35), (0.4, 1), (-0.8, 0.9))):
        q = g.vec(g.u * a + g.v * b, (g.v * a - g.u * b) * 14 + seed * 3.1 + i * 7)
        q = g.warp(q, 0.004, 25)
        n = g.noise(26, 2, 0.5, vec=q).step(0.70, 0.76) * g.noise(9 + i * 3, 2).step(0.45, 0.62)
        out = n if out is None else out.max(n)
    return out


def steel(name='acier', base=(0.50, 0.49, 0.47), grime=0.4, blood=0.0, rough=0.30, along='v', edge=0.0015, heat=0.0, rust=0.2):
    """Acier forgé poli : stries de meulage, piqûres, film gras, rayures."""
    g = G(name)
    s, t = (g.u, g.v) if along == 'v' else (g.v, g.u)
    grind = g.noise(900, 2, vec=g.vec(s, t * 0.02))
    grind2 = g.noise(150, 3, vec=g.vec(s, t * 0.05))
    n1, n2 = g.noise(16, 6, 0.6), g.noise(90, 5, 0.6)
    hammer = g.voro(48, vec=g.warp(g.P, 0.01, 20), feature='SMOOTH_F1')
    scr = _scratches(g, 2)
    dark = (n1 * 0.6 + n2 * 0.4).step(0.60 - grime * 0.22, 0.78 - grime * 0.2)
    col = g.mix(base, tuple(c * 0.52 for c in base), dark * 0.85)
    col = g.mulc(col, g.grey(grind * 0.35 + 0.82))
    if heat:
        h = n1.step(0.35, 0.65) * heat
        col = g.mix(col, (0.20, 0.13, 0.10), h * 0.7)
    rr = ((1 - g.ao(0.02)) * 0.8 + n2 * 0.5).step(0.72 - rust * 0.3, 0.95 - rust * 0.25) * min(rust * 2, 1)
    col = g.mix(col, g.mix((0.10, 0.035, 0.014), (0.24, 0.09, 0.03), g.noise(300, 2)), rr * 0.85)
    r = grind * 0.12 + grind2 * 0.12 + rough - 0.12 + dark * 0.28 + rr * 0.4
    e = g.edge(edge)
    col = g.mix(col, (0.74, 0.73, 0.70), (e * (n2 + 0.3)).step(0.2, 0.7).max(scr * 0.6))
    r = g.lerp(r, 0.2, e * 0.6)
    met = 1 - rr * 0.8 - dark * 0.08
    col, r = _soot(g, col, r, grime * 0.35, 0.02)
    col, r, b = _blood(g, col, r, blood)
    if blood > 0:
        met = met * (1 - b)
    h = grind * 0.00006 + hammer * 0.0012 - scr * 0.00012 + n2 * 0.00018 - rr * n2 * 0.0004
    return g.finish(col, r, met, h, bevel=edge, ao=0.05)


def bronze(name='bronze', base=(0.40, 0.23, 0.10), patina=0.5, wear=1.0, soot=0.4, edge=0.004, green=(0.075, 0.13, 0.095)):
    g = G(name)
    n1, n2, n3 = g.noise(4.5, 7, 0.62, 0.6), g.noise(45, 5, 0.6), g.noise(240, 3)
    col = g.mix(tuple(c * 0.45 for c in base), base, n2.step(0.32, 0.7))
    streak = g.noise(22, 5, 0.6, vec=g.scale(g.P, (1, 1, 0.12)))
    ao = g.ao(0.05)
    p = (n1 * 0.45 + streak * 0.45 + (1 - ao) * 0.4).step(0.66 - patina * 0.26, 0.80 - patina * 0.2)
    pc = g.mix(green, tuple(c * 0.4 for c in green), n3.step(0.35, 0.65))
    col = g.mix(col, pc, p * 0.85)
    r = g.lerp(n2 * 0.25 + 0.28, 0.85, p)
    met = 1 - p * 0.85
    scr = _scratches(g, 5)
    e = ((g.edge(edge) * (n2 + 0.25)).step(0.12, 0.5) * wear).max(scr * 0.6)
    col = g.mix(col, (0.62, 0.40, 0.20), e)
    r = g.lerp(r, 0.25, e)
    met = met.max(e)
    col, r = _soot(g, col, r, soot)
    h = n2 * 0.0009 + n3 * 0.0003 + p * n3 * 0.0006 - scr * 0.0002 + n1 * 0.002
    return g.finish(col, r, met, h, bevel=edge)


def leather(name='cuir', base=(0.085, 0.045, 0.024), wear=0.6, soot=0.5, mud=0.4, crack=1.0, blood=0.0, edge=0.004, rough=0.56, grain=1.0, burn=0.0):
    """Cuir craquelé : cellules de grain, plis, griffures claires, bords usés."""
    g = G(name)
    q = g.warp(g.P, 0.012, 18)
    cells = g.voro(260, 'DISTANCE_TO_EDGE', q)
    big = g.voro(38, 'DISTANCE_TO_EDGE', g.warp(g.P, 0.03, 12))
    n1, n2, n3 = g.noise(6, 6, 0.6), g.noise(38, 5, 0.62), g.noise(150, 3)
    crk = big.step(0.030, 0.0) * n1.step(0.40, 0.62) * crack
    scr = _scratches(g, 3)
    col = g.mix(tuple(c * 0.5 for c in base), tuple(min(c * 1.75, 1) for c in base), (n1 * 0.6 + n2 * 0.4).step(0.32, 0.68))
    col = g.mix(col, tuple(c * 0.35 for c in base), cells.step(0.05, 0.0) * 0.5)
    w = (g.edge(edge) * (n2 + 0.3)).step(0.12, 0.6).max(scr * 0.7).max(n2.step(0.60, 0.75) * 0.45) * wear
    col = g.mix(col, (0.30, 0.19, 0.11), w * 0.75)
    col = g.mix(col, (0.018, 0.011, 0.008), crk * 0.85)
    if burn:
        # éclaboussures de fonte : gerbes groupées de petites brûlures, pas des pois réguliers
        b = (g.voro(34, vec=g.warp(g.P, 0.02, 30)).step(0.26, 0.10) * n1.step(0.50, 0.62)).max(n1.step(0.62, 0.78) * n2.step(0.42, 0.60) * 0.7) * burn
        col = g.mix(col, (0.008, 0.007, 0.006), b)
    r = n2 * 0.25 + rough - 0.10 + w * 0.18 + crk * 0.2
    col, r = _soot(g, col, r, soot)
    col, r, _ = _blood(g, col, r, blood)
    col, r = _mud(g, col, r, mud)
    h = cells.step(0.0, 0.18) * 0.00055 * grain + n2 * 0.0014 + n1 * 0.003 - crk * 0.0016 - scr * 0.0003 + n3 * 0.0003
    return g.finish(col, r, 0.0, h, bevel=edge)


def cloth(name='drap', base=(0.10, 0.085, 0.07), weave=420.0, soot=0.4, mud=0.5, blood=0.0, folds=1.0, var=0.5, twill=False, rough=0.92, stripe=None, fuzz=0.5):
    """Tissu : trame croisée en duv, plis, taches, bords passés. weave = fils par mètre."""
    g = G(name)
    q = g.warp(g.D, 0.0025, 60)
    u, v, _ = g.xyz(q)
    k = weave * 3.14159
    if twill:
        a = ((u + v) * k).sin() * 0.5 + 0.5
        w = a * 0.75 + ((u - v) * k * 0.5).sin() * 0.12
    else:
        a, b = (u * k).sin(), (v * k).sin()
        w = (a * b) * 0.5 + 0.5
        w = w * 0.7 + (g.noise(weave * 0.8, 1, vec=g.vec(u, v * 0.06)) + g.noise(weave * 0.8, 1, vec=g.vec(u * 0.06, v))) * 0.25
    n1, n2, n3 = g.noise(5, 6, 0.6), g.noise(28, 5, 0.62), g.noise(500, 2)
    col = g.mix(tuple(c * (1 - var * 0.7) for c in base), tuple(min(c * (1 + var), 1) for c in base), (n1 * 0.6 + n2 * 0.4).step(0.30, 0.70))
    if stripe:
        per, wid, sc = stripe
        s = (g.u * (1 / per)).fract()
        s2 = (g.v * (1 / per)).fract()
        m = s.step(wid, wid * 0.8) * 0.75
        m2 = s2.step(wid, wid * 0.8) * 0.75
        col = g.mix(col, sc, (m + m2) * 0.55)
    col = g.mulc(col, g.grey(w * 0.75 + 0.50))
    fade = g.edge(0.004).max(n2.step(0.62, 0.74) * 0.35) * 0.5
    col = g.mix(col, tuple(min(c * 2.3 + 0.03, 1) for c in base), fade)
    r = n2 * 0.12 + rough - 0.08
    col, r = _soot(g, col, r, soot, 0.07)
    col, r, _ = _blood(g, col, r, blood)
    col, r = _mud(g, col, r, mud)
    f1 = g.noise(7, 3, 0.45, 1.6, vec=g.scale(g.P, (1.7, 1.7, 0.6)))
    f2 = g.noise(16, 3, 0.5, 2.0, vec=g.scale(g.P, (1.3, 1.3, 0.8)))
    fold = (1 - (f1 * 2 - 1).abs()) * 0.012 + (1 - (f2 * 2 - 1).abs()) * 0.005
    h = w * 0.00045 + fold * folds + n3 * 0.0003 * fuzz + n2 * 0.0008
    return g.finish(col, r, 0.0, h, bevel=0.003)


def mail(name='mailles', ring=0.0125, rust=0.5, soot=0.5, mud=0.2):
    """Cotte de mailles : deux nappes d'anneaux entrelacés, en duv."""
    g = G(name)
    s = 1 / ring

    def layer(ou, ov, sq):
        a = (g.u * s + ou).fract() - 0.5
        b = (g.v * s * 1.25 + ov).fract() - 0.5
        rr = (a * a + b * b * sq).sqrt()
        ringm = (rr - 0.36).abs()
        return ringm.step(0.15, 0.03), (a * 3.0)
    r1, t1 = layer(0, 0, 0.75)
    r2, t2 = layer(0.5, 0.5, 0.75)
    h1, h2 = r1 * (t1 * 0.28 + 0.75), r2 * (0.75 - t2 * 0.28)
    h = h1.max(h2)
    n1, n2 = g.noise(8, 5), g.noise(120, 3)
    col = g.mix((0.010, 0.009, 0.008), (0.30, 0.285, 0.27), h.step(0.15, 0.8))
    rm = (n1 * 0.7 + n2 * 0.4).step(0.68 - rust * 0.3, 0.80 - rust * 0.2)
    col = g.mix(col, g.mulc((0.20, 0.08, 0.03), g.grey(h + 0.15)), rm * 0.8)
    r = g.lerp(0.42, 0.85, rm.max(h.step(0.4, 0.1)))
    met = h.step(0.1, 0.35) * (1 - rm * 0.7)
    col, r = _soot(g, col, r, soot * 0.7)
    col, r = _mud(g, col, r, mud)
    f = g.noise(7, 3, 0.45, 1.5, vec=g.scale(g.P, (1.8, 1.8, 0.6)))
    return g.finish(col, r, met, h * 0.0022 + (1 - (f * 2 - 1).abs()) * 0.012, bevel=0)


def wood(name='bois', base=(0.17, 0.095, 0.045), axis='v', wear=0.6, soot=0.4, mud=0.0, rough=0.62, plank=0.0, blood=0.0, edge=0.004):
    """Bois : cernes étirés le long de duv, fibres, polissage de main."""
    g = G(name)
    s, t = (g.u, g.v) if axis == 'v' else (g.v, g.u)
    q = g.vec(s, t * 0.07, g.noise(1.5, 2) * 0.05)
    n = g.noise(24, 4, 0.55, 1.1, vec=q)
    rings = ((n * 26).sin() * 0.5 + 0.5)
    fib = g.noise(420, 3, 0.6, vec=g.vec(s, t * 0.025))
    n1, n2 = g.noise(5, 5), g.noise(45, 5, 0.6)
    col = g.mix(tuple(c * 0.45 for c in base), tuple(min(c * 1.45, 1) for c in base), rings * 0.6 + fib * 0.4)
    col = g.mulc(col, g.grey(n1 * 0.7 + 0.6))
    crack = g.noise(60, 2, 0.5, vec=g.vec(s, t * 0.03)).step(0.71, 0.77)
    if plank:
        k = (s / plank).fract()
        gap = (k - 0.5).abs().step(0.475, 0.492)
        crack = crack.max(gap)
        col = g.mulc(col, g.grey(g.new('ShaderNodeTexWhiteNoise', 0, Vector=g.vec((s / plank).floor())) * 0.6 + 0.65))
    e = (g.edge(edge) * (n2 + 0.3)).step(0.15, 0.6) * wear
    col = g.mix(col, tuple(min(c * 2.2, 1) for c in base), e * 0.7)
    col = g.mix(col, (0.012, 0.008, 0.005), crack * 0.9)
    r = fib * 0.2 + rough - 0.08 + crack * 0.2 - e * 0.1
    col, r = _soot(g, col, r, soot)
    col, r, _ = _blood(g, col, r, blood)
    col, r = _mud(g, col, r, mud)
    h = rings * 0.0005 + fib * 0.0006 - crack * 0.0025 + n2 * 0.0008
    return g.finish(col, r, 0.0, h, bevel=edge)
