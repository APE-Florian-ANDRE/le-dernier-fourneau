"""Cloche de relève : potence de chêne ferrée, cloche de bronze, battant et sa corde. 2,60 m, face vers -Y.
Deux cloches, chacune sur son os : « saine » à sa place, « fendue » deux mètres derrière, pour que l'une n'assombrisse pas l'autre à la cuisson.
Le jeu réduit l'une à rien et met l'autre à la place (src/world/cloche/bells.ts).
Clip « Frappe » (4 s) : le coup part à l'instant 0, la cloche balance, le battant la suit à contretemps, puis tout s'apaise."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import band, plank
from lib.clips import write_all
from lib.rig import Skel
from lib.sdf import Solid, decimate, push
from lib.solve import about, rx

A = np.array
X, HANG, LIP = .13, 2.27, 1.36        # aplomb de la cloche, axe de balancement, bord
POST = -.46
ASIDE = 2.2                           # recul de la cloche fendue
# profil extérieur, du bord au cerveau : (rayon, hauteur au-dessus du bord)
OUT = [(.372, .000), (.380, .018), (.366, .050), (.330, .105), (.292, .185), (.264, .280), (.248, .380), (.240, .480), (.226, .560), (.190, .612), (.130, .640), (.060, .650), (.0008, .652)]


def whole():
    """Cloche saine : robe, filets et intérieur."""
    pr = [tuple(p[:2]) for p in geo.smooth_path([(a, b, 0) for a, b in OUT], 17)]
    o = geo.lathe('robe', [(max(r, .0008), LIP + z) for r, z in pr], 34, cap=(False, False))
    push(o, lambda P, N: .0018 * NZ(P, 11, 2))
    i = geo.lathe('ame', [(max(r - .030, .0008), LIP + z * .955 + .004) for r, z in pr[::2]], 22, cap=(False, False))
    i.data.flip_normals()
    b = geo.lathe('levre', [(.342, LIP + .004), (.350, LIP - .004), (.366, LIP - .004), (.372, LIP + .001)], 34, cap=(False, False))
    f = [geo.lathe('filet', [(r - .004, LIP + z - t), (r + .006, LIP + z), (r - .004, LIP + z + t)], 34, cap=(False, False)) for r, z, t in ((.338, .092, .011), (.324, .120, .008), (.2415, .480, .011))]
    return [o, i, b, *f]


def cracked():
    """La même, fendue du bord à l'épaule, un éclat parti."""
    so = Solid((-.42, -.42, -.04), (.42, .42, .70), .0105)
    so.revolve(geo.smooth_path([(max(a - .013, 0), b, 0) for a, b in OUT], 26)[:, :2], .0145)
    zz = [(.060, -.05), (-.004, .075), (.062, .165), (-.012, .270), (.040, .360), (-.010, .455), (.014, .540)]
    w = [.060, .044, .038, .030, .024, .016, .008]
    for (p0, w0), (p1, w1) in zip(zip(zz[:-1], w[:-1]), zip(zz[1:], w[1:])):
        d = A([p1[0] - p0[0], 0, p1[1] - p0[1]])
        L = np.linalg.norm(d)
        u = d / L
        Rm = np.stack([np.cross((0, 1, 0), u), (0, 1, 0), u], 1)
        so.box((A([p0[0], 0, p0[1]]) + A([p1[0], 0, p1[1]])) / 2 + A([0, -.30, 0]), ((w0 + w1) / 2, .19, L / 2 + .010), .002, .003, rot=Rm, op='sub')
    for an, r in ((.42, .115), (2.6, .050), (4.3, .072)):
        so.ell((math.sin(an) * .36, -math.cos(an) * .36, -.010), (r * 1.2, r * 1.2, r), .004, op='sub')
    o = so.mesh('fendue')
    push(o, lambda P, N: .003 * NZ(P, 9, 2))
    decimate(o, 1500)
    geo.axisuv(o, (0, 0, 0), (0, 0, .5), .25)
    # une bride a lâché : elle pend de travers
    return geo.xf(o, geo.M4(geo.R('Y', 11), (X - .055, ASIDE, LIP - .015)))


def build():
    S = Skel()
    S.H = 1.0
    S.add('socle', None, (0, 0, 0), (0, 0, .5), .5)
    S.add('cloche', 'socle', (X, 0, HANG), (X, 0, 1.8), .3)
    S.add('saine', 'cloche', (X, 0, 2.0), (X, 0, 1.6), .3)
    S.add('fendue', 'cloche', (X, ASIDE, 2.0), (X, ASIDE, 1.6), .3)
    S.add('battant', 'cloche', (X, 0, LIP + .56), (X, 0, 1.4), .3)
    k = Kit('p_cloche', 896, S, maxtri=4400)
    bo = mats.wood('chene', (.140, .084, .045), wear=.8, soot=.5, mud=.25, edge=.006)
    fe = mats.iron('fer', (.125, .116, .108), rust=.48, wear=1.1, soot=.5, edge=.004)
    br = mats.bronze('bronze', (.60, .35, .13), patina=.18, wear=1.2, soot=.22, edge=.006)
    vb = mats.bronze('bronze_mort', (.24, .15, .075), patina=.8, wear=.6, soot=.7, edge=.004)
    co = mats2.rope('corde', turns=60)
    f = 'socle'
    # potence : montant, semelle en croix, écharpes, bras
    k.add(plank((POST, 0, 1.28), (.082, .082, 1.28), 2, seed=3, bev=.014, wob=.007, cuts=7), bo, f)
    k.add(plank((POST + .10, 0, .060), (.44, .085, .060), 0, seed=8, bev=.013, wob=.005), bo, f)
    k.add(plank((POST, 0, .064), (.080, .46, .058), 1, seed=9, bev=.013, wob=.005), bo, f)
    for d in ((1, 0), (0, 1), (0, -1)):
        r = .42 if d[0] else .38
        p, q = A([POST + d[0] * r, d[1] * r, .11]), A([POST + d[0] * .07, d[1] * .07, .72])
        k.add(geo.axisuv(geo.sweep('jambe', np.linspace(p, q, 4), .040, 8, power=5), p, q), bo, f)
    k.add(plank((.07, 0, 2.46), (.70, .078, .080), 0, seed=30, bev=.014, wob=.007, cuts=8), bo, f)
    p, q = A([POST + .06, 0, 1.70]), A([-.08, 0, 2.40])
    k.add(geo.axisuv(geo.sweep('gousset', np.linspace(p, q, 4), .046, 8, power=5), p, q), bo, f)
    k.add(geo.box('coiffe', (.755, 0, 2.46), (.034, .088, .090), .007, 1), fe, f)
    k.add(geo.box('coiffe', (POST, 0, 2.575), (.092, .092, .022), .007, 1), fe, f)
    for z in (.26, 1.62, 2.33):
        k.add(geo.box('frette', (POST, 0, z), (.089, .089, .028), .004, 1), fe, f)
        for t in (-1, 1):
            k.add(geo.rivet((POST, t * .089, z), (0, t, 0), .014, k=6), fe, f)
    # chapes : deux étriers passés par-dessus le bras, qui portent l'axe
    for s in (-1, 1):
        x = X + s * .150
        k.add(band([(x, -.092, HANG - .03), (x, -.092, 2.45), (x, -.080, 2.548), (x, .080, 2.548), (x, .092, 2.45), (x, .092, HANG - .03)], .052, .014, (1, 0, 0), 14), fe, f)
    k.add(geo.sweep('axe', [(X - .20, 0, HANG), (X + .20, 0, HANG)], .020, 8), fe, 'cloche')
    # joug et anses, communs aux deux cloches
    k.add(plank((X, 0, HANG - .040), (.205, .060, .052), 0, seed=41, bev=.012, wob=.004), bo, 'cloche')
    for s in (-1, 1):
        k.add(geo.sweep('anse', [(X + s * .085, 0, HANG - .02), (X + s * .105, 0, HANG - .115), (X + s * .080, 0, HANG - .200), (X + s * .035, 0, HANG - .260)], .017, 7), fe, 'cloche')
    for o in whole():
        k.add(geo.xf(o, geo.M4(p=(X, 0, 0))), br, 'saine', den=1.1 if o.name.startswith('robe') else .6, sharp=50)
    k.add(cracked(), vb, 'fendue', den=.9, sharp=35)
    # battant, corde et nœud
    m = 'battant'
    k.add(geo.sweep('verge', [(X, 0, LIP + .57), (X, 0, LIP + .06)], .014, 7), fe, m)
    k.add(geo.xf(geo.lathe('poire', [(.012, LIP + .10), (.046, LIP + .055), (.060, LIP + .015), (.050, LIP - .030), (.020, LIP - .060)], 12), geo.M4(p=(X, 0, 0))), fe, m)
    zz = np.linspace(LIP - .05, .92, 9)
    k.add(geo.sweep('corde', np.stack([X + .010 * np.sin(zz * 9), .008 * np.sin(zz * 7), zz], 1), .012, 6), co, m)
    k.add(geo.xf(geo.lathe('noeud', [(.013, .87), (.030, .888), (.032, .915), (.022, .940), (.012, .955)], 8), geo.M4(p=(X, 0, 0))), co, m)

    def frappe(t):
        z = min(1, (4 - t) / .8)
        a = 27 * math.exp(-.62 * t) * math.sin(5.4 * t) * z
        b = -30 * math.exp(-.55 * t) * math.sin(5.4 * t - .5 * min(1, t * 3)) * z
        M = about((X, 0, HANG), rx((a, 0, 0)))
        return {'cloche': M, 'saine': M, 'fendue': M, 'battant': M @ about((X, 0, LIP + .56), rx((b, 0, 0)))}
    finish(k, lambda arm: write_all(arm, S, {'Frappe': (4.0, frappe, False)}), quality=54)
