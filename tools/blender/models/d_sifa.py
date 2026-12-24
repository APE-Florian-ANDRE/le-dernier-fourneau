"""Sifa vue de l'extérieur : éclaireuse légère, capuche et courte cape gris-vert, justaucorps de cuir, carquois, arc et dague."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit
from models import d_commun as dc

A = np.array


def corps():
    S = dc.squelette('arc', H=1.69, shoulder=.88, hunch=.10, girth=.86, stance=1.0)
    F = face.Face(S, width=.92, jaw=.70, chin=.80, nose=.92, nosew=.92, bridge=1.04, brow=.45, cheek=1.28, lips=1.30, mouth=.98, eye=1.08, open=.90, age=.14, hollow=.30, browz=.002, browh=.8, tilt=.10)
    return S, F


def carquois(S):
    """Carquois en biais sur l'omoplate droite et ses flèches."""
    J, H = S.j, S.H
    a, b = J['spine'] + A([.045, .175, -.02]), J['neck'] + A([-.105, .175, .015])
    d = (b - a) / np.linalg.norm(b - a)
    P = [a + (b - a) * q for q in np.linspace(0, 1, 7)]
    c = geo.sweep('carquois', P, [.034, .040, .042, .044, .046, .048, .049], 11, (1, .78), up=(0, 1, 0))
    f = [geo.sweep('cercle', [b + d * x for x in (-.030, -.004)], [.0510, .0520], 11, (1, .78), up=(0, 1, 0)), geo.sweep('fond', [a - d * .006, a + d * .028], [.036, .041], 11, (1, .78), up=(0, 1, 0))]
    h, pl, rg = [], [], np.random.default_rng(5)
    s = np.cross(d, A([0, 1., 0])); s /= np.linalg.norm(s); u = np.cross(s, d)
    for i in range(6):
        o = b + s * (.026 * math.cos(i * 2.4) * (i > 0)) + u * (.018 * math.sin(i * 2.4) * (i > 0))
        e = o + (d + s * rg.normal(0, .03) + u * rg.normal(0, .03)) * (.105 + .02 * rg.random())
        h.append(geo.sweep('fut', [o - d * .03, e], .0036, 5))
        t = (e - o) / np.linalg.norm(e - o)
        for j in range(3):
            w = rg.random() * .4 + j * 2.094
            n = s * math.cos(w) + u * math.sin(w)
            q = [[e - t * x + n * y for y in (.002, r)] for x, r in ((.012, .007), (.022, .0135), (.045, .0135), (.066, .003))]
            pl.append(geo.grid('penne', A(q), thick=.0009))
    return c, f, h, geo.join(pl, 'pennes')


def build():
    S, F = corps()
    J, H = S.j, S.H
    k = Kit('d_sifa', 1536, S, 21500)
    m = dc.matieres()
    peau = mats2.skin('peau', (.205, .112, .070), age=.14, dirt=.22, red=.40, stubble_col=(.030, .020, .016))
    oeil = mats2.eye('oeil', (.055, .032, .016))
    chev = mats2.hair('cheveux', (.022, .016, .013), grey=0, freq=1200)
    drap = mats.cloth('drap', (.050, .060, .046), weave=160, soot=.35, mud=.35, var=.55)
    toile = mats.cloth('chausses', (.052, .046, .040), weave=150, twill=True, soot=.4, mud=.5)
    just = mats.leather('justaucorps', (.075, .043, .026), wear=.9, soot=.4, mud=.2, edge=.004)
    cuir = mats.leather('cuir', (.043, .027, .019), wear=.8, soot=.4, mud=.5, edge=.004)
    bande = mats2.linen('bandes', (.17, .14, .10), soot=.6, blood=0, mud=.7, band=.030)
    bois = mats.wood('bois', (.20, .12, .060), soot=.3, wear=.6)
    plume = mats2.feather('plume', (.21, .19, .16))

    dc.tete(k, F, peau, oeil, chev)
    k.add(geo.xf(poil.cap(F, .0040, .066, -.070, 800, .0020, side=.012), F.M), chev, 'head', keep=True)
    rg, T = np.random.default_rng(3), []
    for sx in (-1, 1):     # mèches échappées de la capuche
        for i in range(4):
            q = i / 3
            T.append(face.lock(F.lay([(sx * (.012 + .030 * q), -.074 + .012 * q, .074 - .010 * q), (sx * (.040 + .018 * q), -.078 + .022 * q, .052 - .012 * q), (sx * (.060 + .004 * q), -.052 + .016 * q, .010 - .020 * q), (sx * (.060 + rg.normal(0, .002)), -.050 + .014 * q, -.030 - .024 * q)], .0045), .0052, 5, .55, up=(sx * .5, -.8, .2), pts=7))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), chev, 'head', keep=True, it=0)
    hd = gear.hood(S, True, .017, .046, tri=1900, amp=.006, seed=11, wide=1.22, point=.045, open_=1.10)
    k.add(hd, drap, gear.HOOD_BIND(S), it=5, keep=True)

    sh = body.shirt(S, .92, .007, chest=1.0, to=.42, tri=2000, amp=.007, seed=9)
    k.add(sh, m['laine'], rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .94, .010, tri=1400, amp=.007, seed=12, to=.70), toile, rig.LOWER)
    dc.bottes(k, S, cuir, cuir, .90, .27, 700)
    zb = J['hips'][2] + .045 * H
    ju = dc.coque(S, .021, zb - .02, J['neck'][2] - .012, g=.96, sein=.010, ep=.010, tri=1400, trou=(.056, .10, .092), nom='justaucorps')
    k.add(ju, just, ['hips', 'spine', 'chest'], soft=.4, it=4, den=1.1, keep=True)
    k.add(body.skirt(S, zb + .02, .400 * H, .136, .194, (.03, .97), 44, 8, .006, .011, 8, .05, 6, sq=(1, .90), freq=9), just, dc.pan_bind(S, zb), it=3)
    b = gear.belt(S, ju, zb + .020, .036, .006)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], m['laiton'], 'hips')
    # laçage du justaucorps
    t = body.bvh(ju)
    for i in range(6):
        z = zb + .075 + .040 * i
        for sg in (-1, 1):
            q = [body.onto(t, (sg * x, -1, z + x * .9), (0, 1, 0), .0025) for x in (-.017, 0, .017)]
            if all(q):
                k.add(geo.sweep('lacet', [h[0] for h in q], .0024, 4), cuir, ['spine', 'chest'], it=0)
    # courte cape, baudrier, carquois
    k.add(gear.cape(S, J['spine'][2] + .03, (.20, .80), .072, .205, 40, 10, .10, 5, waves=7, wave=.010, freq=10), drap, gear.cape_bind(S), it=4)
    st = body.wrap_strap(ju, J['chest'] + A([0, 0, .01]), (-.62, 0, .78), 0, 1, .030, .005, (0, 0, 0), 34, .006)
    k.add(st, cuir, ['spine', 'chest', 'clavicle_r'], it=3)
    c, f, h, pl = carquois(S)
    k.add(c, cuir, 'chest', den=1.0); k.add(f, m['laiton'], 'chest'); k.add(h, bois, 'chest'); k.add(pl, plume, 'chest')
    pc, pr = gear.pouch(A([-.165, .02, zb - .045]), (-1, .1, 0), .075, .085, .042)
    k.add(pc, cuir, 'hips'); k.add(pr, m['laiton'], 'hips')
    # fourreau de dague en travers des reins, à gauche
    P = [A([.150, -.060, zb + .035]) + A([.02, .12, -.26]) * q for q in np.linspace(0, 1, 7)]
    k.add(geo.sweep('fourreau', P, [.022, .021, .020, .018, .016, .013, .007], 8, (.45, 1), up=(1, 0, 0)), cuir, 'hips')
    k.add(geo.sweep('chape', P[:2], [.0245, .0238], 8, (.5, 1), up=(1, 0, 0)), m['laiton'], 'hips')
    for n in 'lr':
        g = dc.genouillere(S, n, .056)
        w = lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}
        k.add(g, cuir, w, it=0)
        k.add(body.wrap_strap(g, J['kn_' + n], (0, 0, 1), 0, 1, .018, .004, (0, 0, 0), 18, .003), cuir, w, it=0)
        a, kn = J['an_' + n], J['kn_' + n]
        rows = []     # bandes de toile sur la tige des bottes
        for q in np.linspace(0, 1, 9):
            c_ = a + (kn - a) * (.22 + .48 * q) + A([0, .006, 0])
            th = np.linspace(0, 2 * math.pi, 16, endpoint=False)
            r = .047 + .012 * q + .0022 * (round(q * 8) % 2)
            rows.append(np.stack([c_[0] + np.cos(th) * r, c_[1] + np.sin(th) * r * 1.06, c_[2] + .010 * np.sin(th + 1)], 1))
        k.add(geo.outward(geo.grid('bandes', A(rows), True, .003)), bande, 'shin_' + n)
    dc.membres(k, S, m, peau, .90)
    dc.finir(k, S, clips(S, F))


def clips(S, F):
    H = S.H
    P = dc.Corps(S, 'arc')
    P.extra = F.extra()
    P.tips = ((0, .305, 0, .01), (0, -.08, 0, .02))
    z = S.j['chest'][2]
    W = (A([-.25, -.32, z - .08]), (.28, -.70, .66), (.10, -.66, -.74))
    L = (A([.33, -.24, z - .20]), (.06, -.58, .81), (.25, -.80, -.55))
    m = dc.Gestes(P, W, L, H, feet=((.02, -.12, 0), (-.03, .11, 0)), fyaw=(10, -30), crouch=.040, lean=8)
    out = {'Idle': m.pose(2.4, blinks=(.5, 1.8), sway=.9, ks={'head': [(0, (0, 0, 0)), (.9, (0, 0, 6)), (1.7, (1, 0, -5))]})}
    out['Walk'] = m.gait(3.2, .56, .46, .10, bob=.012, sway=.008, twist=8, lean=10, arm=.018, drop=.055, roll=1.8, nod=1.0, pitch=(-12, 42), width=.65)
    m.around(out, (2.8, .52), (3.0, .40), lift=.065, lean=7, arm=.008, drop=.055)
    m.pas_chasses(out, 3.0, .40)
    Wr = (A([-.29, -.22, z - .08]), (.05, -.62, .78), (.05, -.78, -.62))
    Lr = (A([.33, -.20, z - .18]), (.04, -.66, .75), (.20, -.86, -.45))
    out['Run'] = m.gait(6.4, .50, .28, .18, True, bob=.020, sway=.005, twist=13, lean=20, arm=.036, W=Wr, Sl=Lr, pitch=(-6, 54), drop=.066, width=.55, roll=1.8, nod=1.2)
    Lb = (A([.36, -.14, z - .18]), (.10, -.55, .83), (.45, -.75, -.50))   # l'arc s'efface pendant la taille
    g = [(0, L), (.26, m.dw(L, (0, -.03, .02))), (.56, Lb), (.72, Lb), (1, L, True)]
    dur, w0, ac = .5, .30, .32
    C = lambda *a, **q: m.coup(dur, w0, ac, *a, g, **q)
    out['Swing_Left'] = C((A([-.38, -.12, z + .16]), (-.45, -.10, .88), (-.60, -.78, -.15)), (A([-.10, -.50, z + .12]), (-.10, -.98, .16), (1, -.10, 0)), (A([.10, -.38, z + .02]), (.88, -.46, .0), (.46, .88, 0)), (-26, 28), (-3, 8))
    out['Swing_Right'] = C((A([.08, -.34, z + .16]), (.74, -.10, .66), (.10, -.98, -.10)), (A([-.10, -.50, z + .12]), (.10, -.98, .14), (-1, -.10, 0)), (A([-.40, -.26, z + .02]), (-.90, -.43, -.02), (-.43, .90, 0)), (24, -28), (2, 6))
    out['Swing_Down'] = C((A([-.20, -.14, z + .42]), (-.05, .35, .93), (0, -.93, .35)), (A([-.10, -.47, z + .22]), (.02, -.88, .48), (0, -.48, -.88)), (A([-.04, -.40, z - .12]), (.10, -.86, -.50), (.05, .50, -.86)), (-14, 14), (-12, 20))
    out['Swing_Up'] = C((A([-.30, -.14, z - .16]), (-.20, -.60, -.77), (-.05, -.77, .62)), (A([-.10, -.48, z - .02]), (.05, -.97, .22), (0, .22, .97)), (A([-.04, -.34, z + .32]), (.22, -.25, .94), (.05, .96, .25)), (-18, 16), (10, -8))
    est = (A([-.27, -.10, z + .02]), (.12, -.99, .05), (0, -.05, -1))
    out['Thrust'] = m.coup(.42, .30, .32, est, (A([-.09, -.50, z + .14]), (.04, -1, .12), (0, -.12, -1)), (A([-.07, -.56, z + .14]), (.02, -1, .12), (0, -.12, -1)), (-24, 28), (-2, 8), g, jeu=((0, .025, 0), (0, 0, 0)), av=.11)
    # Gardes : la dague barre, l'arc reste en retrait.
    G = {'Left': ((A([.05, -.40, z + .12]), (.30, -.30, .90), (.40, -.85, -.35)), (2, 0, 12)), 'Right': ((A([-.29, -.36, z + .12]), (-.22, -.30, .93), (-.20, -.92, -.33)), (2, 0, -12)),
         'Up': ((A([-.15, -.36, z + .32]), (.93, -.20, .30), (0, -.83, -.55)), (-3, 0, 0)), 'Down': ((A([-.14, -.42, z - .14]), (.75, -.50, -.42), (.10, -.55, .82)), (10, 0, 0))}
    for n, (w, ch) in G.items():
        out['Guard_' + n] = m.pose(1.8, w, Lb, {'chest': ch, 'hip': (0, .015, -.026), 'head': (-ch[0] * .6, 0, -ch[2] * .7)}, blinks=(.9,), breath=.5, sway=.3, look=1)
    g0 = (A([-.14, -.38, z + .06]), (.20, -.34, .92), (.10, -.93, -.35))
    g1 = (A([.06, -.46, z + .14]), (.62, -.36, .70), (.55, -.60, -.58))
    out['Parry'] = m.keyed(.35, {'w': [(0, g0), (.14, m.dw(g0, (-.02, .012, 0)), True), (.42, g1), (.58, m.dw(g1, (.01, 0, .01)), True), (1, W, True)], 's': [(0, Lb), (.6, Lb), (1, L, True)],
        'chest': [(0, (3, 0, -10)), (.42, (2, 0, 16)), (.6, (2, 0, 17)), (1, (0, 0, 0), True)], 'hip': [(0, (0, .01, -.02)), (.42, (0, -.035, -.02)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 8)), (.42, (0, 0, -13)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.4, (6,)), (1, (0,))]})
    # Bousculade : l'épaule gauche en avant.
    out['Shove'] = m.keyed(.36, {'w': [(0, W), (.25, m.dw(W, (-.02, .05, 0), (0, 0, -8))), (1, W, True)], 's': [(0, L), (.22, (A([.22, -.34, z - .16]), (-.20, -.20, .96), (.30, -.93, -.13))), (.42, (A([.22, -.34, z - .16]), (-.20, -.20, .96), (.30, -.93, -.13))), (1, L, True)],
        'hip': [(0, (0, .01, -.02)), (.24, (.01, -.10, -.045)), (.45, (.01, -.10, -.045)), (1, (0, 0, 0), True)], 'spine': [(0, (0, 0, -8)), (.24, (8, 0, -18)), (.45, (8, 0, -18)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, -10)), (.24, (8, 0, -24)), (.45, (8, 0, -24)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 14)), (.24, (-12, 0, 36)), (.45, (-12, 0, 36)), (1, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.24, (30, 0, 0)), (.5, (28, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.2, (7,)), (1, (0,))]})
    m.kg = .5
    out['Stagger'] = m.stagger(1.0)
    m.kg = 1.0
    out['Dodge'] = m.esquive(.36, m.dw(W, (.02, .04, -.02), (-6, 0, 0)), m.dw(L, (0, .02, .02)))
    # Arc : le corps se met de profil, la corde vient à la joue droite.
    co = dict(hip=(0, .01, 0), hipr=(0, 0, -20), spine=(-2, 0, -14), chest=(-2, 0, -20))
    hy = -sum(co[n][2] for n in ('hipr', 'spine', 'chest'))
    vi = m.monde((A([-.165, -.62, z + .115]), (-.16, -.01, .99), (0, -1, -.01)), **co)
    m1 = m.monde((A([.02, -.56, z + .03]), (-.20, -.10, .97), (0, -.99, -.10)), **co)
    el = {'el_r': [(0, (-.55, .45, -.75)), (.12, (-1, -.10, .20)), (.42, (-.85, -.50, .30)), (1, (-.88, -.42, .30), True)]}
    af = m.monde((A([-.10, -.36, z + .08]), (0, 0, 1), (0, -1, 0)), **co)
    sq = {n: [(0, (0, 0, 0)), (.42, v), (1, v, True)] for n, v in co.items()}
    out['Bow_Draw'] = m.keyed(.72, {'s': [(0, L), (.22, m1), (.52, vi), (1, vi, True)], 'w': [(0, W), (.22, af), (1, af, True)], **sq, **el,
        'head': [(0, (0, 0, 0)), (.42, (-2, 0, hy * .92)), (1, (0, 4, hy * .96), True)], 'corde': [(0, (0,)), (.24, (1,), True), (1, (1,), True)], 'tir': [(i / 10, (i / 10,)) for i in range(11)]})
    la = m.monde((A([-.20, .0, z + .12]), (-.10, -.20, .97), (0, -.97, -.20)), **co)
    fin = {n: [(0, v), (.35, v, True), (1, (0, 0, 0), True)] for n, v in co.items()}
    out['Bow_Release'] = m.keyed(.3, {'s': [(0, vi), (.2, m.dw(vi, (0, -.012, -.012))), (.4, vi), (1, L, True)], 'w': [(0, la), (.3, la), (1, W, True)], **fin, 'el_r': [(0, (-.88, -.42, .30)), (.4, (-.9, -.2, .1)), (1, (-.55, .45, -.75), True)],
        'head': [(0, (0, 4, hy * .96)), (.35, (-2, 0, hy * .94)), (1, (0, 0, 0), True)], 'corde': [(0, (1,)), (.14, (0,), True), (1, (0,))], 'tir': [(0, (1,)), (.14, (1,)), (1, (1,))]})
    # Volée : trois traits d'un coup, la corde part à 0,15 s.
    q = .15 / .8
    fv = {n: [(0, (0, 0, 0)), (.13, v), (.50, v, True), (1, (0, 0, 0), True)] for n, v in co.items()}
    vh = m.monde((A([-.11, -.58, z + .14]), (-.55, -.02, .83), (0, -1, -.02)), **co)
    lv = m.dw(la, (-.042, 0, 0))   # la main reste devant l'épaule, hors du torse
    out['Skill'] = m.keyed(.8, {'s': [(0, L), (.12, vh), (q, vh, True), (q + .06, m.dw(vh, (0, -.012, -.014))), (.50, vh), (1, L, True)], 'w': [(0, W), (.07, af), (q, lv), (.50, lv), (1, W, True)], **fv, 'el_r': [(0, (-.55, .45, -.75)), (.05, (-1, -.15, .20)), (.13, (-.85, -.50, .30)), (.5, (-.88, -.35, .25)), (1, (-.55, .45, -.75), True)],
        'head': [(0, (0, 0, 0)), (.13, (0, 4, hy * .94)), (.50, (-2, 0, hy * .92)), (1, (0, 0, 0), True)], 'corde': [(0, (0,)), (.07, (1,), True), (q, (1,), True), (q + .05, (0,), True), (1, (0,))], 'tir': [(0, (0,)), (.05, (0,)), (q - .02, (.8,)), (q, (.8,), True), (1, (.8,))]})
    # Salut : l'arc se dresse au côté, le poing droit vient au cœur, la tête s'incline.
    ar = (A([.34, -.26, z - .06]), (.0, -.08, .99), (.25, -.96, -.08))
    pc = (A([.015, -.262, z + .055]), (.94, -.10, .30), (.30, .05, -.95))
    out['Salute'] = m.keyed(1.7, {'s': [(0, L), (.26, ar), (.74, ar, True), (1, L, True)], 'w': [(0, W), (.28, pc), (.70, pc, True), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.26, (0, .03, .026)), (.76, (0, .03, .026)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.26, (-4, 0, 0)), (.54, (8, 0, 0)), (.70, (7, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.26, (-3, 0, 0)), (.54, (17, 0, 0)), (.70, (16, 0, 0)), (.86, (0, 0, 0)), (1, (0, 0, 0), True)]})
    ah = (A([.28, -.16, z + .50]), (-.30, -.08, .95), (.10, -.99, -.05))
    ho = (A([-.29, -.16, z - .24]), (.05, -.80, -.60), (.05, -.60, .80))
    out['Victory'] = m.keyed(2.6, {'s': [(0, L), (.10, m.dw(L, (0, .02, -.02))), (.26, ah), (.40, m.dw(ah, (0, 0, -.04), (3, 0, 0))), (.52, ah), (.76, m.dw(ah, (0, 0, -.015), (1, 0, 1))), (1, ah, True)], 'w': [(0, W), (.28, ho), (1, ho, True)],
        'hip': [(0, (0, 0, 0)), (.10, (0, .02, -.03)), (.26, (.01, .02, .024)), (1, (.01, .02, .022), True)], 'spine': [(0, (0, 0, 0)), (.28, (-5, 0, 0)), (1, (-4, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.28, (-9, 0, -6)), (.42, (-6, 0, -6)), (.54, (-9, 0, -6)), (1, (-7, 0, -6), True)], 'head': [(0, (0, 0, 0)), (.28, (-6, 0, 10)), (.6, (-3, 0, 2)), (1, (-3, 0, 6), True)],
        'jaw': [(0, (0,)), (.24, (11,)), (.44, (12,)), (.56, (2,)), (1, (2,), True)], 'lid': [(0, (0,)), (.66, (0,), True), (.69, (1,)), (.72, (0,), True), (1, (0,))]})
    ge = dict(hip=(0, .02, -.262), hipr=(7, 0, -8), spine=(11, 0, 0), chest=(11, 0, 0))
    te = m.monde((A([-.24, -.34, .40]), (.10, -.55, -.83), (.10, -.83, .55)), **ge)
    bo = m.monde((A([.36, -.36, .74]), (-.05, -.10, .99), (.30, -.95, -.10)), **ge)
    out['Defeat'] = m.genou(2.4, [(.16, m.dw(W, (0, .02, -.08), (20, 0, 0))), (.44, te), (.58, te, True), (1, te, True)], [(.2, L), (.44, bo), (1, bo, True)], dos=(11, 0, 0))
    q = m.couche()
    b1 = m.monde((A([.56, .50, .055]), (.30, -.95, .02), (.95, .30, .0)), **q)
    m.kg = .4
    m.sur = {'s': [(0, L), (.14, m.dw(L, (.08, -.05, .14), (-24, 0, -24))), (.40, (A([.42, -.16, z + .05]), (-.25, -.30, .92), (.60, -.78, -.10))), (.64, b1), (.76, b1, True), (1, b1, True)]}
    d, f, l = m.death_back(1.6)
    m.kg = 1.0
    out['Death'] = d, m.lache(f, d, .2, .3), l
    return out
