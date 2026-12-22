"""Meneur : hampe de frêne dans une crosse de fer, vergue, fanion de toile déchirée peint d'une cloche fendue."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.nodes import G
from lib.sdf import coords
from models.e_commun import A, NZ, harness, rough

TILT = 33                       # la hampe se redresse quand le porteur se voûte
FOOT = A([0, .235, -.200])      # talon de la hampe
TOP, YARD = 1.47, 1.355         # sommet et vergue, le long de la hampe
TOILE = 1.545                   # vergue dans le repère où la toile est peinte


def painted(name='toile', base=(.230, .122, .040), ink=(.020, .013, .010)):
    """Toile grossière teinte, salie ; cloche fendue peinte à la brosse. duv = mètres dans le plan du fanion."""
    g = G(name)
    u, v = g.u, g.v
    k = 210 * math.pi
    w = ((u * k).sin() * (v * k).sin()) * .5 + .5
    n1, n2, n3 = g.noise(5, 6, .6), g.noise(26, 5, .62), g.noise(130, 3)
    col = g.mix(tuple(c * .50 for c in base), tuple(c * 1.30 for c in base), (n1 * .6 + n2 * .4).step(.32, .68))
    wob = (n2 - .5) * .020
    x, y = (u + wob).abs(), v + wob * .6
    bell = (x - (y.step(1.215, 1.045) * .066 + .070)).step(.004, -.004) * y.step(1.030, 1.037) * y.step(1.312, 1.300)
    crown = ((x * x + (y - 1.232) * (y - 1.232) * .80).sqrt()).step(.074, .068) * y.step(1.22, 1.23)
    body = (bell * y.step(1.236, 1.228)).max(crown)
    lip = (x - .148).step(.004, -.004) * y.step(1.018, 1.024) * y.step(1.046, 1.040)
    loop = ((x * x + (y - 1.325) * (y - 1.325)).sqrt() - .022).abs().step(.0085, .0060)
    clap = (x * x + (y - .988) * (y - .988)).sqrt().step(.027, .023)
    zig = ((v * 34).fract() - .5).abs() * .030 + u - .034 + (v - 1.03) * .22
    crack = zig.abs().step(.0045, .0085).max(v.step(1.20, 1.21))
    m = body.max(lip) * crack
    m = m.max(loop).max(clap) * (n3 * .5 + n2 * .7).step(.40, .56) * .94
    col = g.mix(col, ink, m)
    col = g.mulc(col, g.grey(w * .55 + .66))
    dirt = (v + g.noise(9, 4) * .30).step(1.10, .78) * n2.step(.28, .62)
    col = g.mix(col, (.040, .028, .020), dirt * .80)
    st = g.noise(8, 5, .65, 1.2).step(.56, .66) * .65
    col = g.mix(col, tuple(c * .28 for c in base), st)
    col = g.mix(col, (.42, .30, .15), g.edge(.004) * .45)
    f = g.noise(10, 3, .5, 1.6, vec=g.vec(u * 2.2, v * .5))
    return g.finish(col, n2 * .10 + .86, 0.0, w * .0005 + (1 - (f * 2 - 1).abs()) * .008 + n2 * .001, bevel=.002)


def flag(n=32, m=14):
    """Toile lacée sur la vergue : festons entre les liens, plis creusés vers le bas, bas en lambeaux."""
    u = np.linspace(-1, 1, n)
    x0 = u * .292
    ties = np.abs(np.sin((u + 1) * math.pi * 2.5))                       # creux entre deux liens
    top = TOILE - .026 - .020 * ties
    bot = .800 + .040 * np.sin(u * 3 + .5) - .030 + geo.ragged(u * .5 + .5, 5, .110, 8)
    for c, w, h in ((-.62, .070, .27), (.22, .060, .24), (.70, .080, .16)):          # longues déchirures
        bot += h * np.clip(1 - np.abs(u - c) / w, 0, 1) ** .8
    bot += .17 * np.clip((u - .80) / .2, 0, 1) ** 1.5                      # coin arraché
    P = []
    for t in np.linspace(0, 1, m):
        z = top + (bot - top) * t
        q = np.stack([u * 2.1, np.full(n, t * .9), 0 * u], -1).astype(np.float32)
        y = .010 + .030 * t ** .6 * np.sin(u * 8.5 + t * 1.4 + .6) + .016 * t * np.sin(u * 19 + 2 - t) + .030 * t * NZ(q, 1.3, 2) + .012 * ties * (1 - t) + .045 * t * t
        x = x0 * (1 - .075 * math.sin(math.pi * min(t * 1.1, 1)) * np.abs(u) ** 2) + .010 * t * np.sin(u * 7)
        x = x + .020 * t ** 3 * np.sin(u * 23)
        P.append(np.stack([x, -.012 - y, z], 1))
    P = A(P)
    o = geo.outward(geo.grid('fanion', P[::-1], False, .0035))
    li, _, _ = geo.loops(o)
    c = coords(o)[li]
    geo._setuv(o, c[:, [0, 2]])
    return geo.xf(o, geo.M4(p=(0, 0, YARD - TOILE)))


def handbell(p):
    """Clochette de bronze pendue au bout de la vergue."""
    pr = [(.0335, 0), (.0325, .006), (.0245, .024), (.0195, .046), (.0165, .058), (.0080, .066), (.0010, .068)]
    b = geo.lathe('clochette', pr, 12, cap=(False, False))
    i = geo.lathe('dedans', [(r - .0022, z - .0002) for r, z in pr[:5]], 12, cap=(False, True))
    i.data.flip_normals()
    a = geo.lathe('battant', [(.002, -.010), (.0085, -.006), (.0085, .002), (.003, .008), (.002, .045)], 8)
    r = geo.sweep('anneau', [(math.cos(t) * .011, 0, .077 + math.sin(t) * .011) for t in np.linspace(0, 2 * math.pi, 10, endpoint=False)], .0024, 5, up=(0, 1, 0), closed=True)
    return [geo.xf(o, geo.M4(geo.R('Y', 7), p)) for o in (b, i, a, r)]


def build():
    k = Kit('e_fanion', 768, maxtri=4800)
    bo = mats.wood('hampe', (.170, .102, .055), wear=.9, soot=.45, edge=.003)
    fe = mats.iron('fer', (.140, .130, .120), rust=.48, wear=1.1, soot=.45, edge=.0035)
    to = painted()
    cu = mats.leather('cuir', (.075, .043, .025), wear=.8, soot=.45, mud=0, edge=.004)
    co = mats2.rope('corde', turns=60)
    br = mats.bronze('bronze', (.42, .26, .11), patina=.45, soot=.4, edge=.002)
    M = geo.M4(geo.R('X', -TILT), FOOT)

    def put(o, m, **w):
        return k.add([geo.xf(q, M) for q in o] if isinstance(o, list) else geo.xf(o, M), m, **w)
    # hampe, vergue, fer de lance émoussé
    z = np.linspace(-.02, TOP - .03, 18)
    h = geo.sweep('hampe', np.stack([.006 * np.sin(z * 4.1), .005 * np.sin(z * 5.3 + 1), z], 1), .0185 - .0030 * (z / TOP) + .0008 * np.sin(z * 31), 10)
    put(geo.axisuv(h, (0, 0, 0), (0, 0, 1), .017), bo, den=.9)
    x = np.linspace(-.345, .345, 11)
    v = geo.sweep('vergue', np.stack([x, .004 + 0 * x, YARD + .010 * np.sin(x * 5 + .4)], 1), .0125 - .0040 * np.abs(x / .345) ** 2, 8)
    put(geo.axisuv(v, (-1, 0, YARD), (1, 0, YARD), .012), bo)
    put(geo.lathe('douille', [(.0185, TOP - .085), (.0200, TOP - .080), (.0180, TOP - .010), (.0150, TOP)], 11), fe)
    W = [(0, .015), (.18, .026), (.42, .030), (.72, .018), (.93, .006), (1, .002)]
    P = [np.stack([A([w, .3 * w, 0, -.3 * w, -w, -.3 * w, 0, .3 * w]), A([0, .0045, .0085, .0045, 0, -.0045, -.0085, -.0045]) * min(1, w / .015), np.full(8, TOP - .004 + t * .185)], 1) for t, w in W]
    put(geo.outward(geo.grid('fer', A(P), True, cap=(True, True))), fe, sharp=24, den=1.2)
    # croisée ficelée
    for s in (-1, 1):
        t = np.linspace(0, 3 * 2 * math.pi, 22)
        d = np.stack([np.cos(t) * .026, np.sin(t) * .026, np.linspace(-.013, .013, 22)], 1) @ geo.R('Y', s * 45).T + A([0, .002, YARD])
        put(geo.sweep('lien', d, .0042, 5), co)
    put(flag(), to, den=1.45, keep=True, sharp=60)
    # liens de la toile sur la vergue
    for u in (-1, -.6, -.2, .2, .6, 1):
        c = A([u * .286, .004, YARD - .006])
        t = np.linspace(0, 2 * math.pi, 9, endpoint=False)
        put(geo.sweep('lacet', np.stack([c[0] + .004 * np.cos(t), c[1] + np.cos(t) * .0165, c[2] + np.sin(t) * .024], 1), .0036, 5, closed=True), co)
    put(handbell((.322, .004, YARD - .108)), br)
    put(handbell((-.330, .004, YARD - .100)), br)
    # crosse : plaque dorsale bouclée, talonnière, deux colliers sur bras forgés
    s, t = np.meshgrid(np.linspace(-1, 1, 11), np.linspace(-1, 1, 11))
    w = .118 + .022 * t - .020 * np.clip(np.abs(t) - .7, 0, 1)
    pl = np.stack([s * w, .196 - .030 * s ** 2, -.035 + t * .215], -1)
    o = geo.outward(geo.grid('dossier', pl, False, .012))
    rough(o, .002, 16)
    k.add(o, cu, den=1.1)
    for zz in (-.205, -.02, .125):
        xx = np.linspace(-.118, .118, 9)
        k.add(geo.strap('bande', np.stack([xx, .199 - .030 * (xx / .13) ** 2, 0 * xx + zz], 1), .030, .0055, (0, 1, 0)), fe)
        for q in (-.100, .100):
            k.add(geo.rivet((q, .206 - .030 * (q / .13) ** 2, zz), (0, 1, 0), .0078, k=6), fe)
    put(geo.lathe('talon', [(.0010, -.034), (.0200, -.030), (.0245, -.016), (.0240, .062), (.0262, .066), (.0262, .078), (.0205, .080)], 13), fe)
    D = M[:3, :3] @ A([0, 0, 1])
    for zz, h_ in ((-.02, .200), (.125, .375)):
        c = FOOT + D * h_
        put(geo.lathe('collier', [(.0195, h_ - .017), (.0255, h_ - .014), (.0255, h_ + .014), (.0195, h_ + .017)], 13), fe)
        for sx in (-1, 1):
            k.add(geo.sweep('bras', geo.smooth_path([(sx * .062, .200, zz), (sx * .060, .222, zz), (sx * .040, (c[1] + .2) / 2 + .02, (c[2] + zz) / 2), tuple(c + A([sx * .020, -.004, 0]))], 9), .0085, 7, (1, .8), power=3.0), fe)
    harness(k, cu, fe, .036, .108, -.215)
    finish(k, quality=48)
