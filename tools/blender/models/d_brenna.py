"""Brenna vue de l'extérieur : demi-armure de la garde des feux, cotte sous les tassettes, chignon grisonnant, fourreau à gauche."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit
from models import d_commun as dc

A = np.array


def corps():
    S = dc.squelette('bouclier', H=1.78, shoulder=.96, hunch=.05, girth=.96, stance=1.10)
    F = face.Face(S, width=.98, jaw=.84, chin=.90, nose=.94, nosew=.90, bridge=1.08, brow=.66, cheek=1.22, lips=1.15, mouth=1.0, eye=1.0, open=.86, age=.34, hollow=.40, browz=.001, browh=.9, tilt=.06)
    return S, F


def fourreau(S, zb):
    """Fourreau pendu à la hanche gauche, vide : l'épée est au poing."""
    P = geo.smooth_path([(.185, -.050, zb + .045), (.205, .02, zb - .10), (.235, .14, zb - .38), (.265, .27, zb - .70)], 14)
    c = geo.sweep('fourreau', P, np.interp(np.linspace(0, 1, 14), [0, .1, .9, 1], [.031, .030, .021, .012]), 9, (.42, 1), up=(1, 0, 0))
    f = [geo.sweep('chape', P[:2], [.034, .0335], 9, (.46, 1), up=(1, 0, 0)), geo.sweep('bouterolle', P[-3:], [.0235, .021, .008], 9, (.50, 1), up=(1, 0, 0))]
    b = [geo.sweep('belierre', geo.smooth_path([(.150, -.095 + .13 * i, zb + .012), (.190, -.050 + .12 * i, zb - .03 - .05 * i), tuple(P[2 + 2 * i])], 7), .008, 5, (1, .35)) for i in range(2)]
    return c, f, b


def build():
    S, F = corps()
    J, H = S.j, S.H
    k = Kit('d_brenna', 1536, S, 21500)
    m = dc.matieres()
    peau = mats2.skin('peau', (.44, .262, .188), age=.42, dirt=.22, red=.50, stubble_col=(.105, .068, .040))
    oeil = mats2.eye('oeil', (.075, .110, .140))
    chev = mats2.hair('cheveux', (.120, .066, .032), grey=.16, freq=1300)
    plate = mats.iron('plates', (.20, .193, .185), rust=.24, wear=1.2, soot=.42, edge=.004, rough=.38, pits=.6)
    acier = mats.steel('plastron', (.36, .35, .335), grime=.45, rough=.32, edge=.003, rust=.16)
    mail = mats.mail('mailles', .011, rust=.25, soot=.4, mud=.1)
    toile = mats.cloth('chausses', (.040, .034, .034), weave=170, twill=True, soot=.4, mud=.5)
    cuir = mats.leather('cuir', (.050, .029, .019), wear=.8, soot=.4, mud=.5, edge=.004)
    laine = m['laine']

    dc.tete(k, F, peau, oeil, chev)
    k.add(geo.xf(poil.cap(F, .0045, .082, -.052, 1000, .0026, side=.022), F.M), chev, 'head', keep=True)
    rg, T = np.random.default_rng(6), []
    for sx in (-1, 1):     # cheveux tirés vers la nuque, quelques mèches libres aux tempes
        for i in range(8):
            q = i / 7
            T.append(face.lock(F.lay([(sx * (.004 + .054 * q), -.076 + .024 * q, .086 - .028 * q), (sx * (.012 + .056 * q), -.050 + .026 * q, .106 - .048 * q), (sx * (.018 + .056 * q), .010 + .012 * q, .118 - .062 * q), (sx * (.012 + .046 * q), .066 + .006 * q, .086 - .056 * q)], .0060), .0088, 5, .62, up=(sx * q, -.3, 1 - q * .7), pts=7))
        for i in range(2):
            T.append(face.lock(F.lay([(sx * .060, -.046 + .010 * i, .046), (sx * .070, -.040 + .012 * i, .010), (sx * (.068 + rg.normal(0, .002)), -.040 + .014 * i, -.034 - .02 * i)], .003), .0036, 4, .5, up=(sx, -.5, 0), pts=6))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), chev, 'head', keep=True, it=0)
    ch = []
    for f in range(3):     # chignon torsadé
        a = np.linspace(0, 2 * math.pi, 15, endpoint=False)
        p = np.stack([np.cos(a) * (.022 - .006 * f), .108 + .012 * f + .004 * np.sin(a * 2 + f), .012 + np.sin(a) * (.024 - .006 * f)], 1)
        ch.append(geo.sweep('chignon', p, .0135 - .002 * f, 6, closed=True))
    k.add(geo.xf(geo.join(ch, 'chignon'), F.M), chev, 'head', keep=True)

    # gambison de la garde, mailles, plates
    sh = body.shirt(S, .98, .012, to=.42, tri=2300, amp=.006, seed=4)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .98, .010, tri=1300, amp=.007, seed=5, to=.60), toile, rig.LOWER)
    dc.bottes(k, S, cuir, cuir, 1.02, .24, 640)
    zb = J['hips'][2] + .050 * H
    k.add(body.skirt(S, zb + .03, .355 * H, .150, .205, (0, 1), 46, 9, .006, .009, 9, .02, 4, sq=(1, .86), freq=8), mail, dc.pan_bind(S, zb), it=3)
    k.add(body.skirt(S, zb + .02, .330 * H, .144, .200, (0, 1), 40, 7, .005, .012, 8, .02, 7, sq=(1, .85), freq=8), laine, dc.pan_bind(S, zb), it=3)
    cu = dc.coque(S, .032, zb - .012, J['neck'][2] + .012, arete=.014, sein=.004, tri=1500, pente=-.10)
    k.add(cu, acier, ['spine', 'chest'], soft=.3, it=3, den=1.15, sharp=50, keep=True)
    # ceinture de lames puis tassettes
    for i in range(2):
        l = body.skirt(S, zb + .030 - .040 * i, zb - .026 - .040 * i, .160 + .007 * i, .172 + .009 * i, (0, 1), 34, 3, .005, 0, 3, .0, 0, sq=(1, .84))
        k.add(l, plate, 'hips', den=1.1)
        k.add(dc.clous(l, [((math.sin(a) * .5, -math.cos(a) * .5, zb - .006 - .040 * i), (-math.sin(a), math.cos(a), 0)) for a in np.radians([-130, -75, -35, 35, 75, 130])], .0065), m['laiton'], 'hips')
    for sx in (-1, 1):
        for i in range(3):
            z0 = zb - .062 - .064 * i
            t = body.skirt(S, z0, z0 - .078, .180 + .008 * i, .190 + .010 * i, tuple(sorted((sx * .045, sx * .215))), 9, 3, .005, 0, 3, 0, 1 + i, sq=(1, .90))
            side = 'thigh_l' if sx > 0 else 'thigh_r'
            w = (.45, .75, .95)[i]
            k.add(t, plate, lambda P, w=w, side=side: {'hips': 1 - w, side: w}, it=0, den=1.1)
            k.add(dc.clous(t, [((math.sin(a) * .6, -math.cos(a) * .6, z0 - .020), (-math.sin(a), math.cos(a), 0)) for a in (sx * .42, sx * 1.22)], .0062), m['laiton'], lambda P, w=w, side=side: {'hips': 1 - w, side: w}, it=0)
    b = gear.belt(S, sh, zb + .034, .042, .006, off=.030)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], m['laiton'], 'hips')
    # gorgerin
    go = dc.colletin(S, (sh, cu))
    k.add(go, plate, ['chest', 'neck'], soft=.5, it=4, den=1.1)
    for n in 'lr':
        for i, (ob, rv) in enumerate(gear.pauldron(S, n, 3, .108, 1.0, spread=100)):
            bd = {0: {'clavicle_' + n: .7, 'upperarm_' + n: .3}, 1: {'clavicle_' + n: .35, 'upperarm_' + n: .65}, 2: {'upperarm_' + n: 1.0}}[i]
            for o, mt in ((ob, plate), (dc.moitie(rv), m['laiton'])):
                k.add(o, mt, lambda P, bd=bd: dict(bd), it=0, den=1.1)
        k.add(dc.jambiere(S, n, .080, .245, .062, .079), plate, 'shin_' + n, den=1.0)
        g = dc.genouillere(S, n)
        k.add(g, plate, lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
        k.add(dc.clous(g, [(J['kn_' + n] + A([x, -.4, 0]), (0, 1, 0)) for x in (-.048, .048)], .0055), m['laiton'], lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
    # langue de feu rivée sur le cœur, sangles du plastron
    t = body.bvh(cu)
    p, nn = body.onto(t, (.074, -1, J['chest'][2] + .062 * H), (0, 1, 0), .002)
    k.add(dc.flamme(p, nn, 1.05), m['laiton'], 'chest', den=1.4, keep=True)
    k.add(dc.clous(cu, [((sx * x, -1, z), (0, 1, 0)) for sx in (-1, 1) for x, z in ((.105, zb + .02), (.045, zb + .02), (.112, J['chest'][2] + .03), (.070, J['neck'][2] - .040))], .0062), m['laiton'], ['spine', 'chest'], it=0)
    c, f, bb = fourreau(S, zb)
    k.add(c, cuir, 'hips', den=1.0); k.add(f, m['laiton'], 'hips'); k.add(bb, cuir, 'hips')
    dc.membres(k, S, m, peau)
    dc.finir(k, S, clips(S, F), 62)


def clips(S, F):
    H = S.H
    P = dc.Corps(S, 'bouclier')
    P.extra = F.extra()
    P.tips = ((0, .955, 0, .015), (0, -.16, 0, .02))
    z = S.j['chest'][2]
    W = (A([-.27, -.31, z - .10]), (.16, -.52, .84), (.10, -.84, -.52))
    # Bouclier : (poing, face, haut) -> canal s (poing, pouce, phalanges).
    B = dc.ecu
    L = B((.12, -.27, z + .04), (.72, -.69, .03))
    m = dc.Gestes(P, W, L, H, feet=((.025, -.10, 0), (-.030, .10, 0)), fyaw=(10, -26), crouch=.030, lean=6)
    out = {'Idle': m.pose(2.8, blinks=(.7, 2.0), ks={'head': [(0, (0, 0, 0)), (1.4, (1, 0, 3))]})}
    out['Walk'] = m.gait(3.2, .58, .47, .095, bob=.012, sway=.010, twist=8, lean=8, arm=.012, drop=.050, roll=2.0, nod=1.2, pitch=(-12, 40))
    m.around(out, (2.8, .54), (3.0, .42), lift=.06, lean=5, arm=.006, drop=.050)
    m.pas_chasses(out, 3.0, .42)
    Wr = (A([-.30, -.20, z - .10]), (-.10, -.35, .93), (.05, -.93, -.35))
    Lr = B((.17, -.26, z + .00), (.62, -.78, .05))
    out['Run'] = m.gait(6.4, .50, .29, .17, True, bob=.020, sway=.006, twist=12, lean=17, arm=.030, W=Wr, Sl=Lr, pitch=(-6, 52), drop=.060, width=.6, roll=2.0, nod=1.4)
    # Le bouclier s'écarte pour laisser passer la lame, puis revient.
    ouvre = B((.23, -.22, z + .02), (.80, -.60, .05))
    pousse = B((.15, -.33, z + .03), (.30, -.95, .05))
    g = [(0, L), (.26, pousse), (.47, ouvre), (.68, ouvre), (1, L, True)]
    dur, w0, ac = .55, .32, .30
    out['Swing_Left'] = m.coup(dur, w0, ac, (A([-.44, -.04, z + .20]), (-.50, .52, .69), (-.55, -.80, .20)), (A([-.10, -.52, z + .18]), (.04, -1, .20), (1, .04, 0)), (A([.12, -.42, z + .04]), (.88, -.46, .02), (.46, .88, 0)), (-24, 26), (-4, 8), g)
    out['Swing_Right'] = m.coup(dur, w0, ac, (A([.06, -.34, z + .22]), (.72, .10, .68), (.10, -.99, .04)), (A([-.10, -.53, z + .17]), (0, -1, .18), (-1, 0, 0)), (A([-.46, -.24, z + .02]), (-.93, -.36, -.06), (-.36, .93, 0)), (22, -26), (2, 6),
                                [(0, L), (.24, B((.20, -.20, z - .04), (.80, -.60, .0))), (.66, B((.21, -.19, z - .02), (.80, -.60, .0))), (1, L, True)], tete=.9)
    out['Swing_Down'] = m.coup(dur, w0, ac, (A([-.22, -.10, z + .50]), (-.06, .60, .80), (0, -.80, .60)), (A([-.12, -.50, z + .24]), (.02, -.90, .44), (0, -.44, -.90)), (A([-.05, -.42, z - .12]), (.10, -.90, -.42), (.05, .42, -.90)), (-13, 12), (-11, 18), g, av=.06)
    out['Swing_Up'] = m.coup(dur, w0, ac, (A([-.34, -.10, z - .16]), (-.22, -.42, -.88), (-.05, -.90, .43)), (A([-.12, -.50, z - .02]), (.05, -.98, .18), (0, .18, .98)), (A([-.05, -.36, z + .38]), (.22, -.18, .96), (.05, .98, .18)), (-18, 14), (8, -8), g)
    est = (A([-.27, -.02, z + .06]), (.12, -.99, .05), (0, -.05, -1))
    out['Thrust'] = m.coup(.5, .32, .30, est, (A([-.09, -.54, z + .19]), (.04, -1, .16), (0, -.16, -1)), (A([-.07, -.61, z + .18]), (.02, -1, .17), (0, -.17, -1)), (-20, 26), (-2, 6), g, jeu=((0, .03, 0), (0, 0, 0)), av=.09)
    # Gardes : le bouclier couvre le côté menacé, la lame attend derrière.
    Wg = (A([-.29, -.18, z - .06]), (.10, -.72, .68), (.05, -.68, -.73))
    G = {'Left': (B((.17, -.34, z + .09), (.55, -.83, .02)), (3, 0, 8)), 'Right': (B((-.05, -.39, z + .08), (-.50, -.86, .02)), (3, 0, -10)),
         'Up': (B((.06, -.36, z + .30), (.05, -.80, .60)), (-2, 0, 0)), 'Down': (B((.08, -.37, z - .10), (.05, -.98, -.18)), (9, 0, 0))}
    for n, (b, ch) in G.items():
        out['Guard_' + n] = m.pose(1.8, Wg, b, {'chest': ch, 'hip': (0, .01, -.022), 'head': (-ch[0] * .6, 0, -ch[2] * .7)}, blinks=(.9,), breath=.5, sway=.3, look=1)
    Lg = B((.08, -.36, z + .10), (.10, -.99, .02))
    out['Parry'] = m.keyed(.35, {
        's': [(0, Lg), (.14, m.dw(Lg, (0, .012, -.005)), True), (.42, B((.17, -.43, z + .16), (.52, -.84, .15))), (.58, B((.19, -.42, z + .17), (.58, -.80, .15)), True), (1, L, True)],
        'w': [(0, Wg), (.5, m.dw(Wg, (-.02, .02, .03), (-8, 0, -6))), (1, W, True)],
        'chest': [(0, (3, 0, -8)), (.42, (1, 0, 14)), (.6, (1, 0, 15)), (1, (0, 0, 0), True)], 'hip': [(0, (0, .01, -.02)), (.42, (0, -.03, -.02)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 6)), (.42, (0, 0, -11)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.4, (7,)), (1, (0,))]})
    out['Shove'] = m.keyed(.36, {
        's': [(0, B((.10, -.30, z + .06), (.10, -.99, 0))), (.22, B((.08, -.50, z + .11), (.05, -1, 0))), (.42, B((.08, -.50, z + .11), (.05, -1, 0)), True), (1, L, True)],
        'w': [(0, W), (.25, m.dw(W, (-.03, .09, .02), (0, 0, -8))), (1, W, True)],
        'hip': [(0, (0, .01, -.02)), (.24, (.01, -.085, -.035)), (.45, (.01, -.085, -.035)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, -6)), (.24, (6, 0, -10)), (.45, (6, 0, -10)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, -8)), (.24, (6, 0, -14)), (.45, (6, 0, -14)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 8)), (.24, (-8, 0, 20)), (.45, (-8, 0, 20)), (1, (0, 0, 0), True)], 'fr_r': [(0, (0, 0, 0)), (.24, (30, 0, 0)), (.5, (28, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.2, (8,)), (1, (0,))]})
    m.kg = .35
    out['Stagger'] = m.stagger(1.0)
    m.kg = 1.0
    out['Dodge'] = m.esquive(.36, m.dw(W, (.02, .05, -.03), (-6, 0, 0)), B((.09, -.32, z + .05), (.25, -.95, .02)))
    # Sans arc : l'arme s'arme derrière le bouclier, puis revient.
    ar = (A([-.33, -.02, z + .10]), (.05, -.80, .60), (0, -.60, -.80))
    out['Bow_Draw'] = m.keyed(.72, {'w': [(0, W), (.6, ar), (1, ar, True)], 's': [(0, L), (.6, G['Left'][0]), (1, G['Left'][0], True)], 'chest': [(0, (0, 0, 0)), (.7, (0, 0, -14)), (1, (0, 0, -14), True)], 'head': [(0, (0, 0, 0)), (.7, (0, 0, 11)), (1, (0, 0, 11), True)]})
    out['Bow_Release'] = m.keyed(.3, {'w': [(0, ar), (1, W, True)], 's': [(0, G['Left'][0]), (1, L, True)], 'chest': [(0, (0, 0, -14)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 11)), (1, (0, 0, 0), True)]})
    # Cri de ralliement : l'épée monte droit, la voix porte.
    ha = (A([-.25, -.14, z + .56]), (-.08, -.10, .99), (0, -.99, -.10))
    Lc = B((.24, -.20, z - .02), (.75, -.66, .10))
    out['Skill'] = m.keyed(.9, {
        'w': [(0, W), (.14, m.dw(W, (0, .05, -.05), (6, 0, 0))), (.36, ha), (.50, m.dw(ha, (0, 0, .015), (-3, 0, 0))), (.72, m.dw(ha, (0, -.01, 0), (2, 0, 0))), (1, W, True)],
        's': [(0, L), (.34, Lc), (.74, Lc), (1, L, True)], 'jaw': [(0, (0,)), (.28, (4,)), (.38, (19,)), (.66, (17,)), (.80, (2,)), (1, (0,))],
        'hip': [(0, (0, 0, 0)), (.14, (0, .02, -.03)), (.40, (0, -.01, .012)), (.72, (0, -.01, .010)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.14, (5, 0, 0)), (.40, (-8, 0, 0)), (.72, (-7, 0, 0)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.14, (6, 0, -4)), (.40, (-11, 0, 4)), (.72, (-9, 0, 4)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.14, (4, 0, 0)), (.40, (-6, 0, 0)), (.55, (-8, 0, 4)), (.72, (-6, 0, -3)), (1, (0, 0, 0), True)]})
    # Salut : lame dressée devant le visage, puis abaissée au côté.
    pr = (A([-.08, -.36, z + .10]), (.03, .04, 1), (-.99, -.10, .03))
    ab = (A([-.40, -.20, z - .22]), (-.42, -.62, -.66), (-.20, -.62, .75))
    Ls = B((.22, -.22, z - .02), (.75, -.66, .05))
    out['Salute'] = m.keyed(1.7, {
        'w': [(0, W), (.24, pr), (.46, m.dw(pr, (0, 0, .006)), True), (.66, ab), (.80, m.dw(ab, (0, .004, -.004)), True), (1, W, True)], 's': [(0, L), (.24, Ls), (.80, Ls), (1, L, True)],
        'hip': [(0, (0, 0, 0)), (.24, (0, .03, .022)), (.80, (0, .03, .022)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.24, (-2, 0, 0)), (.46, (-2, 0, 0)), (.64, (13, 0, 0)), (.76, (13, 0, 0)), (.90, (0, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.24, (-4, 0, 0)), (.64, (4, 0, -3)), (.78, (4, 0, -3)), (1, (0, 0, 0), True)]})
    vh = (A([-.28, -.12, z + .55]), (-.16, .02, .99), (0, -.99, .02))
    out['Victory'] = m.keyed(2.6, {
        'w': [(0, W), (.10, m.dw(W, (0, .04, -.06), (8, 0, 0))), (.26, vh), (.44, m.dw(vh, (0, 0, -.02), (3, 0, 2))), (.60, vh), (.78, m.dw(vh, (0, -.01, -.02), (2, 0, 1))), (1, vh, True)],
        's': [(0, L), (.26, Lc), (.62, m.dw(Lc, (.01, 0, .01))), (1, Lc, True)],
        'hip': [(0, (0, 0, 0)), (.10, (0, .02, -.03)), (.26, (0, .02, .020)), (1, (0, .02, .018), True)],
        'spine': [(0, (0, 0, 0)), (.10, (4, 0, 0)), (.28, (-6, 0, 0)), (.64, (-4, 0, 0)), (1, (-5, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.10, (4, 0, 0)), (.28, (-10, 0, 5)), (.46, (-7, 0, 5)), (.64, (-10, 0, 5)), (.82, (-7, 0, 5)), (1, (-8, 0, 5), True)],
        'head': [(0, (0, 0, 0)), (.28, (-4, 0, -4)), (.6, (-2, 0, 8)), (1, (-2, 0, -2), True)], 'jaw': [(0, (0,)), (.24, (12,)), (.40, (14,)), (.52, (2,)), (1, (2,), True)],
        'lid': [(0, (0,)), (.66, (0,), True), (.69, (1,)), (.72, (0,), True), (1, (0,))]})
    ge = dict(hip=(0, .02, -.262), hipr=(7, 0, -8), spine=(10, 0, 0), chest=(10, 0, 0))
    pl = m.monde((A([-.26, -.47, .87]), (.10, -.10, -.99), (.20, -.97, .10)), **ge)
    bo = m.monde(B((.30, -.30, .56), (.80, -.60, .08)), **ge)
    out['Defeat'] = m.genou(2.4, [(.16, m.dw(W, (0, .02, -.10), (24, 0, 0))), (.42, pl), (.58, pl, True), (1, pl, True)], [(.2, Ls), (.44, bo), (1, bo, True)])
    q = m.couche()
    b1 = m.monde(B((.60, .62, .10), (.10, .05, .99), (.35, -.9, 0)), **q)
    m.kg = .4
    m.sur = {'s': [(0, L), (.14, m.dw(L, (.08, -.05, .14), (-24, 0, -24))), (.36, B((.36, -.20, z - .06), (.90, -.42, .10))), (.52, B((.42, -.24, z - .02), (.75, -.60, .30))), (.66, b1), (.76, b1, True), (1, b1, True)]}
    d, f, l = m.death_back(1.7)
    m.kg = 1.0
    out['Death'] = d, m.lache(f, d), l
    return out
