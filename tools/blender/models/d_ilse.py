"""Ilse vue de l'extérieur : haleuse longue et sèche, couronne de tresse blond cendré, paletot ciré matelassé, chaîne en baudrier, lance à deux mains."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit
from models import d_commun as dc
from models.d_oric import finir, mort, orteils, tour

A = np.array
PRISE = .44   # poing gauche, le long de la hampe


def corps():
    S = dc.squelette('poing', H=1.80, shoulder=.91, hunch=.08, girth=.90, stance=1.12, arm=1.03)
    F = face.Face(S, width=.95, jaw=.74, chin=.86, nose=1.04, nosew=.90, bridge=1.10, brow=.60, cheek=1.30, lips=1.05, mouth=1.02, eye=1.0, open=.84, age=.44, hollow=.46, browz=.001, browh=.85, tilt=.05)
    return S, F


def tresse(F, P, r=.0115, tours=9.0, brins=3, ferme=True):
    """Tresse à trois brins le long d'un chemin, repère du visage."""
    c = geo.smooth_path([tuple(p) for p in P], 84)
    _, sd, up = geo.frames(c, closed=ferme)
    v = np.linspace(0, 1, len(c), endpoint=not ferme)
    T = []
    for f in range(brins):
        ph = v * 2 * math.pi * tours + f * 2 * math.pi / 3
        T.append(geo.sweep('tresse', c + sd * (np.sin(ph) * r * .85)[:, None] + up * (np.sin(2 * ph) * r * .40)[:, None], r * .80, 5, closed=ferme))
    return geo.join(T, 'tresse')


def build():
    S, F = corps()
    J, H = S.j, S.H
    k = Kit('d_ilse', 1536, S, 21500)
    m = dc.matieres()
    peau = mats2.skin('peau', (.455, .275, .200), age=.46, dirt=.26, red=.62, stubble_col=(.120, .085, .050))
    oeil = mats2.eye('oeil', (.120, .165, .175))
    chev = mats2.hair('cheveux', (.235, .160, .080), grey=.34, freq=1300)
    paletot = mats.cloth('paletot', (.030, .045, .062), weave=150, soot=.35, mud=.3, var=.5, rough=.72)
    toile = mats.cloth('chausses', (.056, .048, .040), weave=145, twill=True, soot=.45, mud=.6)
    ocre = mats.cloth('echarpe', (.250, .125, .030), weave=130, soot=.35, mud=.1)
    cuir = mats.leather('cuir', (.052, .030, .019), wear=.9, soot=.4, mud=.5, edge=.004)
    clair = mats.leather('harnais', (.150, .078, .036), wear=1.0, soot=.35, mud=.3, edge=.004)
    chaine = mats.iron('chaine', (.190, .180, .170), rust=.36, wear=1.5, soot=.3, edge=.003, rough=.40)

    corde = mats2.rope('corde', (.25, .18, .10), turns=90)
    dc.tete(k, F, peau, oeil, chev)
    k.add(geo.xf(poil.cap(F, .0048, .078, -.056, 1000, .0024, side=.020), F.M), chev, 'head', keep=True)
    # couronne de tresse, mèches de tempe
    P = tour(.086, .078, .096, n=22, ferme=True)
    P[:, 2] += .018 * (P[:, 1] - .012) / .096
    k.add(geo.xf(tresse(F, np.concatenate([P, P[:1]])[:-1]), F.M), chev, 'head', keep=True)
    rg, T = np.random.default_rng(12), []
    for sx in (-1, 1):
        for i in range(3):
            T.append(face.lock(F.lay([(sx * (.050 + .006 * i), -.070 + .010 * i, .060), (sx * (.064 + .002 * i), -.052 + .012 * i, .020), (sx * (.066 + rg.normal(0, .002)), -.046 + .014 * i, -.026 - .014 * i)], .0035), .0042, 4, .5, up=(sx, -.5, 0), pts=7))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), chev, 'head', keep=True, it=0)

    zb = J['hips'][2] + .046 * H
    sh = body.shirt(S, .98, .012, to=.42, tri=2300, amp=.008, seed=14, hem=zb + .004)
    k.add(sh, m['laine'], rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .97, .012, tri=1350, amp=.008, seed=15, to=.66), toile, rig.LOWER)
    dc.bottes(k, S, cuir, cuir, 1.0, .27, 700)
    # paletot matelassé, fendu devant, pans jusqu'aux genoux
    pa = dc.coque(S, .027, zb - .02, J['neck'][2] - .004, g=.98, sein=.006, ep=.012, tri=1500, trou=(.058, .10, .094), nom='paletot')
    k.add(pa, paletot, ['hips', 'spine', 'chest'], soft=.4, it=4, den=1.1, keep=True)
    k.add(body.skirt(S, zb + .02, .330 * H, .158, .230, (.02, .98), 48, 9, .008, .012, 8, .03, 16, sq=(1, .95), freq=8), paletot, dc.pan_bind(S, zb), it=3)
    t = body.bvh(pa)
    for i in range(5):      # coutures du matelassage
        z = zb + .055 + .058 * i
        q = [body.onto(t, (math.sin(a), -math.cos(a), z), (-math.sin(a), math.cos(a), 0), .0012) for a in np.linspace(0, 2 * math.pi, 30, endpoint=False)]
        q = [h[0] for h in q if h]
        if len(q) > 22:
            k.add(geo.sweep('couture', q, .0026, 4, closed=True), clair, ['hips', 'spine', 'chest'], it=3)
    b = gear.belt(S, pa, zb + .022, .054, .007)
    k.add(b[0], clair, 'hips'); k.add(b[1:], m['laiton'], 'hips')
    # écharpe ocre serrée au cou, un pan sur la poitrine
    zn = J['neck'][2]
    for i, (dz, r) in enumerate(((.012, .080), (.036, .072))):
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
        c = J['neck'] + A([0, -.012 - .006 * i, dz])
        k.add(geo.sweep('echarpe', np.stack([c[0] + np.cos(a) * r, c[1] + np.sin(a) * r * 1.02, c[2] + .012 * np.sin(a + .6 * i) + .004 * np.sin(5 * a)], 1), .021 - .002 * i, 8, (1, .9), up=(0, 0, 1), closed=True), ocre, ['chest', 'neck'], soft=.6, it=3)
    q = [body.onto(t, (.052 + .012 * i / 5, -1, zn - .045 - .030 * i), (0, 1, 0), .008) for i in range(6)]
    if all(q):
        k.add(geo.strap('pan', geo.smooth_path([tuple(h[0]) for h in q], 12), .058, .007, (0, -1, 0)), ocre, 'chest', it=1)
    # chaîne en baudrier : de l'épaule gauche à la hanche droite, en travers de la poitrine
    for d in (0,):
        top = J['chest'][2] + .055 * H
        q = geo.smooth_path([(-.130, -.6, zb + .085 + d), (-.020, -.6, zb + .215 + d), (.075 + d * .3, -.5, top + .02), (.112 + d * .3, -.02, J['sh_l'][2] + .10), (.070, .5, top), (-.050, .6, zb + .19 + d), (-.150, .35, zb + .075 + d), (-.190, -.10, zb + .05 + d)], 46)
        q, _ = body.drape(t, q, lambda p: A([p[0] * .75, J['chest'][1], min(p[2], zn - .06)]), .011)
        c, _ = geo.chain([tuple(p) for p in q], .060, .041, .0068, 8, 4)
        k.add(c, chaine, ['hips', 'spine', 'chest', 'clavicle_l'], it=2)
    # épaulière de cuir à gauche, où porte la chaîne
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'l', 3, .112, 1.0, spread=98)):
        bd = {0: {'clavicle_l': .7, 'upperarm_l': .3}, 1: {'clavicle_l': .35, 'upperarm_l': .65}, 2: {'upperarm_l': 1.0}}[i]
        for o, mt in ((ob, clair), (dc.moitie(rv), m['laiton'])):
            k.add(o, mt, lambda P, bd=bd: dict(bd), it=0, den=1.1)
    # rouleau de corde à la hanche gauche, sacoche à droite, flamme de laiton
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    for i in range(4):
        c = A([.196 + .007 * i, -.030 + .004 * i, zb - .095])
        k.add(geo.sweep('corde', np.stack([np.full(22, c[0]) + .010 * np.cos(a), c[1] + np.cos(a) * (.062 - .003 * i), c[2] + np.sin(a) * (.088 - .004 * i)], 1), .0085, 6, up=(1, 0, 0), closed=True), corde, 'hips', it=0)
    pc, pr = gear.pouch(A([-.190, -.02, zb - .055]), (-1, -.2, 0), .085, .095, .048)
    k.add(pc, cuir, 'hips'); k.add(pr, m['laiton'], 'hips')
    p, nn = body.onto(t, (-.070, -1, J['chest'][2] + .055 * H), (0, 1, 0), .002)
    k.add(dc.flamme(p, nn, .9), m['laiton'], 'chest', den=1.3, keep=True)
    for n in 'lr':
        w = lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}
        g = dc.genouillere(S, n, .062)
        k.add(g, clair, w, it=0)
        k.add(body.wrap_strap(g, J['kn_' + n], (0, 0, 1), 0, 1, .020, .004, (0, 0, 0), 18, .003), cuir, w, it=0)
    dc.membres(k, S, {**m, 'manche': paletot}, peau, .98)
    finir(k, S, clips(S, F), [('solenne', 'head', chapeau(F)), ('yselt', 'chest', treuil(S, pa))], 60)


def chapeau(F):
    """Solenne : large chapeau de toile cirée des mariniers, bord battu, jugulaire de corde."""
    cire, corde = mats.leather('cire', (.088, .066, .030), wear=1.0, soot=.35, mud=.2, edge=.004), mats.cloth('ganse', (.28, .20, .11), weave=60, soot=.3)
    rows = []
    for r, z in ((.004, .196), (.050, .192), (.084, .176), (.098, .140), (.104, .092), (.108, .082), (.150, .068), (.192, .050), (.212, .040)):
        a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        bat = max(0, (r - .108) / .104)
        rows.append(np.stack([np.cos(a) * r, .014 + np.sin(a) * r * 1.10, z + bat * (.020 * np.cos(2 * a) + .010 * np.sin(3 * a + 1) + .030 * np.sin(a))], 1))
    P = [(geo.outward(geo.grid('chapeau', A(rows), True, .004)), cire), (geo.sweep('ganse', tour(.096, .107, .118, n=30, y=.014, ferme=True), .0085, 6, up=(0, 0, 1), closed=True), corde)]
    P.append((geo.sweep('ourlet', rows[-1], .0052, 5, closed=True), cire))
    return [(geo.xf(ob, F.M), mt) for ob, mt in P]


def treuil(S, pa):
    """Yselt : le treuil du puits porté sur le dos, deux roues dentées et leur tambour de chaîne."""
    J = S.j
    fer, laiton, bois = mats.iron('treuil', (.150, .143, .137), rust=.30, wear=1.3, soot=.45, edge=.004, rough=.42), mats.bronze('dents', (.52, .31, .11), patina=.2, soot=.35, edge=.003), mats.wood('tambour', (.19, .11, .055), wear=.9, soot=.4)
    zn = J['neck'][2]
    h = body.onto(body.bvh(pa), (0, 1, zn - .16), (0, -1, 0))
    c = A([0, h[0][1] + .105, zn - .13])
    P, a = [], np.linspace(0, 2 * math.pi, 28, endpoint=False)
    M = lambda x: geo.look(c + A([x, 0, 0]), (1, 0, 0))
    P.append((geo.xf(geo.lathe('tambour', [(.050, -.115), (.050, .115)], 18), M(0)), bois))
    for i in range(6):
        P.append((geo.sweep('chaine', np.stack([np.full(28, c[0] - .080 + .032 * i) + .010 * np.sin(a), c[1] + np.cos(a) * .061, c[2] + np.sin(a) * .061], 1), .0125, 6, up=(1, 0, 0), closed=True), fer))
    for sx in (-1, 1):
        P.append((geo.sweep('roue', np.stack([np.full(28, c[0] + sx * .130), c[1] + np.cos(a) * .118, c[2] + np.sin(a) * .118], 1), .0130, 6, up=(1, 0, 0), closed=True), fer))
        for i in range(14):
            q = i * math.pi / 7
            d = A([0, math.cos(q), math.sin(q)])
            o = c + A([sx * .130, 0, 0]) + d * .134
            P.append((geo.sweep('dent', [o - d * .008, o + d * .016], [.0125, .0085], 5), laiton))
        for i in range(3):
            d = A([0, math.cos(i * math.pi / 3 + .3), math.sin(i * math.pi / 3 + .3)])
            o = c + A([sx * .130, 0, 0])
            P.append((geo.sweep('rayon', [o - d * .115, o + d * .115], .0085, 5), fer))
        P.append((geo.sweep('patte', [c + A([sx * .105, 0, 0]), c + A([sx * .100, -.060, .030]), c + A([sx * .095, -.110, .060])], .0110, 5), fer))
    return P


def clips(S, F):
    H = S.H
    P = dc.Corps(S, 'poing', two=(PRISE, geo.R('Y', 20)))
    P.extra = {**F.extra(), **{'toe_' + n: orteils(S, n) for n in 'lr'}}
    P.tips = ((0, 1.33, 0, .012), (0, 1.03, 0, .03), (0, -.43, 0, .02))
    z = S.j['chest'][2]
    B = (0, -.12, -1)       # phalanges de la main arrière : l'avant-bras descend vers la hampe
    W = (A([-.25, -.15, z - .17]), (.24, -.93, .31), B)
    L = (A([.30, -.24, z - .20]), (0, -1, .1), (.3, -.1, -1))
    m = dc.Gestes(P, W, L, H, feet=((.03, -.14, 0), (-.03, .13, 0)), fyaw=(10, -34), crouch=.034, lean=7, rest={'el_l': (1, .0, -.45), 'el_r': (-1, .35, -.35)})
    out = {'Idle': m.pose(3.0, blinks=(.8, 2.1), ks={'head': [(0, (0, 0, 0)), (1.5, (1.5, 0, 4))]})}
    out['Walk'] = m.gait(3.2, .58, .46, .090, bob=.012, sway=.010, twist=6, lean=9, arm=.010, drop=.048, roll=1.8, nod=1.1, pitch=(-12, 40))
    m.around(out, (2.8, .54), (3.0, .43), lift=.06, lean=7, arm=.006, drop=.048)
    m.pas_chasses(out, 3.0, .43)
    Wr = (A([-.25, -.16, z - .16]), (.34, -.80, .50), (0, -.55, -.84))
    out['Run'] = m.gait(6.4, .50, .30, .16, True, bob=.020, sway=.006, twist=8, lean=16, arm=.018, W=Wr, pitch=(-6, 50), drop=.056, width=.65, roll=1.8, nod=1.3)
    g = [(0, L), (1, L, True)]
    dur, w0, ac = .72, .36, .28
    C = lambda *a, **q: m.coup(dur, w0, ac, *a, g, av=.06, **q)
    out['Swing_Left'] = C((A([-.28, -.10, z - .04]), (-.52, -.78, .34), (-.25, -.25, -.93)), (A([-.17, -.30, z - .05]), (.18, -.98, .06), B), (A([-.08, -.30, z - .08]), (.80, -.60, -.02), (.10, .10, -1)), (-34, 32), (-2, 8), glisse=(-.10, -.12, -.14))
    out['Swing_Right'] = C((A([-.02, -.30, z - .03]), (.82, -.50, .28), (.25, -.10, -.96)), (A([-.17, -.30, z - .05]), (.18, -.98, .06), B), (A([-.27, -.14, z - .08]), (-.52, -.85, .02), (0, -.02, -1)), (32, -32), (0, 8), glisse=(-.14, -.12, -.12))
    out['Swing_Down'] = C((A([-.20, -.18, z + .20]), (.10, -.52, .85), (0, -.85, -.52)), (A([-.18, -.30, z + .10]), (.16, -.96, .22), (0, -.22, -.97)), (A([-.18, -.28, z - .12]), (.18, -.96, -.17), (0, .17, -.98)), (-12, 10), (-10, 16), glisse=(-.10, -.13, -.15))
    out['Swing_Up'] = C((A([-.22, -.14, z - .22]), (.16, -.84, -.52), (0, .52, -.85)), (A([-.18, -.28, z - .08]), (.16, -.98, .10), B), (A([-.18, -.26, z + .02]), (.10, -.62, .78), (0, -.78, -.62)), (-16, 14), (12, -6), glisse=(-.08, -.12, -.14))
    # L'estoc : la main arrière pousse, la hampe file dans la main avant.
    out['Thrust'] = m.coup(.60, .40, .24, (A([-.30, .06, z - .13]), (.26, -.96, .12), B), (A([-.20, -.28, z - .04]), (.21, -.975, .08), B), (A([-.13, -.48, z + .00]), (.16, -.985, .06), B), (-30, 30), (-2, 12), g, jeu=((0, .02, 0), (0, 0, 0)), glisse=(.02, -.17, -.29), av=.13)
    G = {'Left': ((A([.06, -.40, z - .30]), (.06, -.10, .99), (.25, -.96, -.10)), (2, 0, 8)), 'Right': ((A([-.29, -.32, z - .30]), (.10, -.12, .99), (-.15, -.98, -.10)), (2, 0, -10)),
         'Up': ((A([-.27, -.36, z + .30]), (.98, -.05, .18), (0, -.95, -.30)), (-3, 0, 0)), 'Down': ((A([-.27, -.38, z - .27]), (.98, -.08, -.14), (-.1, -.99, 0)), (9, 0, 0))}
    for n, (w, ch) in G.items():
        out['Guard_' + n] = m.pose(1.8, w, None, {'chest': ch, 'hip': (0, .01, -.022), 'head': (-ch[0] * .6, 0, -ch[2] * .7), 'slide': (-.06,)}, blinks=(.9,), breath=.5, sway=.3, look=1)
    gw = (A([-.12, -.40, z - .22]), (.10, -.14, .98), (0, -.99, -.14))
    ch = (A([-.04, -.44, z - .18]), (.42, -.24, .87), (.1, -.96, -.28))
    out['Parry'] = m.keyed(.35, {'w': [(0, gw), (.14, m.dw(gw, (0, .015, -.005)), True), (.42, ch), (.58, m.dw(ch, (.01, 0, .01)), True), (1, W, True)], 'slide': [(0, (-.08,)), (.6, (-.08,)), (1, (0,), True)],
        'chest': [(0, (3, 0, -8)), (.42, (2, 0, 13)), (.6, (2, 0, 14)), (1, (0, 0, 0), True)], 'hip': [(0, (0, .01, -.02)), (.42, (0, -.030, -.02)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 6)), (.42, (0, 0, -10)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.4, (6,)), (1, (0,))]})
    b0 = (A([-.25, -.32, z - .02]), (.97, -.10, .18), (0, -.98, -.2))
    b1 = (A([-.25, -.49, z + .04]), (.97, -.10, .18), (0, -.98, -.2))
    out['Shove'] = m.keyed(.36, {'w': [(0, b0), (.22, b1), (.42, b1, True), (1, W, True)], 'slide': [(0, (-.04,)), (.5, (-.04,)), (1, (0,), True)],
        'hip': [(0, (0, .015, -.02)), (.24, (0, -.080, -.032)), (.45, (0, -.080, -.032)), (1, (0, 0, 0), True)], 'spine': [(0, (0, 0, 0)), (.24, (8, 0, 0)), (.45, (8, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.24, (6, 0, 0)), (.45, (6, 0, 0)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 0)), (.24, (-10, 0, 0)), (.45, (-10, 0, 0)), (1, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.24, (28, 0, 0)), (.5, (26, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.2, (8,)), (1, (0,))]})
    m.sur = {'w': [(0, W), (.13, m.dw(W, (-.02, .02, .06), (-12, 0, 8))), (.4, m.dw(W, (0, .01, -.03), (8, 0, 5))), (.65, m.dw(W, (0, .01, -.03), (9, 0, 2))), (1, W, True)]}
    out['Stagger'] = m.stagger(1.0)
    out['Dodge'] = m.esquive(.36, m.dw(W, (.02, .02, .03), (-6, 0, 0)), L)
    ar = (A([-.26, -.12, z + .02]), (.10, -.80, .58), (0, -.58, -.80))
    out['Bow_Draw'] = m.keyed(.72, {'w': [(0, W), (.6, ar), (1, ar, True)], 'chest': [(0, (0, 0, 0)), (.7, (0, 0, -14)), (1, (0, 0, -14), True)], 'head': [(0, (0, 0, 0)), (.7, (0, 0, 11)), (1, (0, 0, 11), True)]})
    out['Bow_Release'] = m.keyed(.3, {'w': [(0, ar), (1, W, True)], 'chest': [(0, (0, 0, -14)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 11)), (1, (0, 0, 0), True)]})
    # Le Halage : la main gauche quitte la hampe, jette le grappin (0,30 s), puis tire tout le corps en arrière.
    por = (A([-.30, -.10, z - .20]), (.02, -.70, .71), (0, -.71, -.70))
    q = .30 / .95
    ks = {n: [(0, (0, 0, 0)), (.15, a), (q, b), (.50, b), (.72, c), (.84, c), (1, (0, 0, 0), True)] for n, a, b, c in (
        ('chest', (-2, 0, 24), (8, 0, -26), (-6, 0, 20)), ('spine', (-3, 0, 10), (6, 0, -10), (-5, 0, 8)), ('hip', (0, .03, -.02), (0, -.06, -.04), (0, .055, -.075)), ('head', (2, 0, -24), (-8, 0, 26), (5, 0, -20)))}
    out['Skill'] = m.keyed(.95, {'w': [(0, W), (.14, por), (.84, por, True), (1, W, True)], 'lh': [(0, (1,)), (.07, (0,)), (.88, (0,)), (1, (1,), True)],
        's': [(0, L), (.15, (A([.34, .10, z + .10]), (-.2, -.2, .96), (.1, -.98, -.18))), (q, (A([.12, -.56, z + .12]), (-.35, 0, .94), (0, -1, .05))), (.50, (A([.13, -.54, z + .08]), (-.35, 0, .94), (0, -1, -.05))),
              (.72, (A([.31, -.02, z - .12]), (-.35, -.2, .92), (.05, -.96, -.28))), (.84, (A([.31, -.02, z - .12]), (-.35, -.2, .92), (.05, -.96, -.28))), (1, L)],
        **ks, 'jaw': [(0, (0,)), (.2, (4,)), (q, (13,)), (.6, (4,)), (.74, (11,)), (1, (0,))]})
    # Salut : lance dressée à droite, poing gauche sur le cœur.
    pl = (A([-.33, -.24, z - .28]), (-.03, -.06, 1), (0, -1, -.06))
    co = (A([.080, -.262, z + .050]), (-.90, -.10, .42), (-.42, -.05, -.90))
    li = [(0, (1,)), (.14, (0,)), (.82, (0,)), (1, (1,), True)]
    out['Salute'] = m.keyed(1.6, {'w': [(0, W), (.26, pl), (.74, pl, True), (1, W, True)], 's': [(0, L), (.12, L), (.34, co), (.70, co, True), (.84, L), (1, L)], 'lh': li,
        'hip': [(0, (0, 0, 0)), (.26, (0, .03, .018)), (.76, (0, .03, .018)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.26, (-3, 0, 0)), (.56, (6, 0, 0)), (.70, (5, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.3, (-3, 0, 0)), (.56, (14, 0, 0)), (.70, (13, 0, 0)), (.86, (0, 0, 0)), (1, (0, 0, 0), True)]})
    vh = (A([-.28, -.26, z + .44]), (.86, -.05, .50), (0, -.99, -.10))
    out['Victory'] = m.keyed(2.5, {'w': [(0, W), (.10, m.dw(W, (0, 0, -.03), (6, 0, 0))), (.27, vh), (.40, m.dw(vh, (0, 0, -.06), (2, 0, 0))), (.52, vh), (1, vh, True)], 'slide': [(0, (0,)), (.27, (-.06,)), (1, (-.06,), True)],
        'hip': [(0, (0, 0, 0)), (.10, (0, .02, -.03)), (.27, (0, .02, .014)), (.40, (0, .02, -.004)), (.52, (0, .02, .014)), (1, (0, .02, .012), True)],
        'spine': [(0, (0, 0, 0)), (.28, (-5, 0, 0)), (1, (-4, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.28, (-8, 0, 0)), (.40, (-5, 0, 0)), (.52, (-8, 0, 0)), (1, (-6, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.28, (-4, 0, 0)), (.6, (-1, 0, -9)), (1, (-1, 0, 2), True)], 'jaw': [(0, (0,)), (.24, (12,)), (.50, (12,)), (.64, (2,)), (1, (2,), True)], 'lid': [(0, (0,)), (.70, (0,), True), (.73, (1,)), (.76, (0,), True), (1, (0,))]})
    # Défaite : à genou, accrochée à la lance plantée.
    ge = dict(hip=(0, .02, -.262), hipr=(7, 0, -8), spine=(10, 0, 0), chest=(10, 0, 0))
    pq = m.monde((A([-.16, -.56, .52]), (.04, .10, .99), (.10, -.99, .10)), **ge)
    out['Defeat'] = m.genou(2.4, [(.16, m.dw(W, (0, .0, -.04), (14, 0, 0))), (.42, pq), (.58, pq, True), (1, pq, True)], [(1, L, True)], dos=(10, 0, 0), extra={'slide': [(0, (0,)), (.42, (-.10,)), (1, (-.10,), True)]})
    out['Death'] = mort(m, W, L)
    return out
