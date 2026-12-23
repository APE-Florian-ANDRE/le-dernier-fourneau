"""Oric vu de l'extérieur : forgeron massif, tablier de cuir brûlé, barbe courte, une seule épaulière, marteau à deux mains."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit

from models import d_commun as dc

A = np.array

def corps():
    S = dc.squelette('poing', H=1.88, shoulder=1.13, hunch=.18, girth=1.14, stance=1.25, arm=1.05)
    F = face.Face(S, width=1.08, jaw=1.15, chin=1.15, nose=1.15, nosew=1.25, bridge=1.0, brow=1.4, cheek=.95, lips=.85, mouth=1.05, eye=.94, open=.80, age=.55, hollow=.15, browz=-.001, browh=1.2, tilt=.0)
    return S, F

def barbe(F):
    """Barbe drue taillée court : elle suit la mâchoire, moustache comprise."""
    b = poil.beard(F, .022, 1300, 1.0, seed=3)[0]
    T, rg = [], np.random.default_rng(8)
    for sx in (-1, 1):
        for i in range(5):
            q = i / 4
            T.append(face.lock(F.lay([(sx * (.004 + .006 * q), -.12, F.mz + .015), (sx * (.018 + .008 * q), -.115, F.mz + .009 - .003 * q), (sx * (.034 + .004 * q), -.10, F.mz - .010 - .010 * q)], .005), .0042, 4, .6, up=(0, -1, .2), pts=6))
    return b, geo.join(T, 'moustache')

def build():
    S, F = corps()
    J, H = S.j, S.H
    k = Kit('d_oric', 1536, S, 21500)
    m = dc.matieres()
    peau = mats2.skin('peau', (.40, .222, .150), age=.55, dirt=.45, red=.65, stubble_col=(.050, .030, .020))
    oeil = mats2.eye('oeil', (.085, .060, .032))
    poils = mats2.hair('poils', (.060, .034, .020), grey=.22, freq=1100)
    lin = mats.cloth('chemise', (.074, .026, .019), weave=190, soot=.5, mud=.1)
    toile = mats.cloth('chausses', (.050, .043, .038), weave=140, twill=True, soot=.5, mud=.6)
    tabl = mats.leather('tablier', (.070, .038, .022), wear=.8, soot=.55, mud=.35, edge=.005, burn=.8)
    cuir = mats.leather('cuir', (.045, .027, .018), wear=.8, soot=.4, mud=.6, edge=.004)
    plate = mats.iron('plates', (.155, .148, .14), rust=.35, wear=1.3, soot=.5, edge=.004, rough=.42)

    dc.tete(k, F, peau, oeil, poils)
    k.add(geo.xf(poil.cap(F, .0025, .070, -.060, 900, .0012, side=.010, freq=90), F.M), poils, 'head', keep=True)
    b, mo = barbe(F)
    k.add(geo.xf(b, F.M), poils, poil.beard_bind(F), it=1, keep=True)
    k.add(geo.xf(mo, F.M), poils, 'head', keep=True, it=0)

    sh = body.shirt(S, 1.06, .016, belly=.022, to=.42, tri=2400, amp=.009, seed=3)
    k.add(sh, lin, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, 1.02, .014, tri=1500, amp=.009, seed=8, to=.62), toile, rig.LOWER)
    dc.bottes(k, S, cuir, cuir, 1.12, .20, 760)
    # tablier : bavette, pan fendu, bretelles croisées, large ceinturon
    zb = J['hips'][2] + .040 * H
    bi = gear.bib(S, sh, zb - .01, J['chest'][2] + .060 * H, .165, .118, .007, .007, 13, 12)
    k.add(bi, tabl, ['hips', 'spine', 'chest'], den=1.1)
    pan = geo.join([body.skirt(S, zb + .02, .27 * H, .206, .262, arc, 17, 9, .007, .009, 5, .05, 5, sq=(1, .94), freq=8) for arc in ((-.27, .006), (-.004, .27))], 'pan')
    k.add(pan, tabl, dc.pan_bind(S, zb), it=2)
    k.add(body.skirt(S, zb + .01, .40 * H, .192, .232, (.26, .74), 22, 7, .006, .012, 6, .04, 9, sq=(1, .92), freq=7), lin, dc.pan_bind(S, zb), it=3)
    c = gear.belt(S, pan, zb + .012, .062, .008, inside=False)
    k.add(c[0], cuir, 'hips'); k.add(c[1:], m['laiton'], 'hips')
    t = body.bvh(sh)
    for sx in (-1, 1):
        top = J['chest'][2] + .055 * H
        q = geo.smooth_path([(sx * .102, -.6, top), (sx * .108, -.35, top + .10), (sx * .108, -.02, top + .5), (sx * .09, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .12, .6, zb + .04)], 30)
        q, nn = body.drape(t, q, lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)]), .008)
        k.add(geo.strap('bretelle', q, .040, .006, nn), cuir, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(dc.moitie(geo.rivet(q[0] + nn[0] * .006, nn[0], .013)), m['laiton'], 'chest')
    p, nn = body.onto(body.bvh(bi), (0, -1, J['chest'][2] + .018 * H), (0, 1, 0), .002)
    k.add(dc.flamme(p, nn, 1.1), m['laiton'], 'chest', den=1.3, keep=True)
    # pince de forge à droite, sacoche à rivets à gauche, coins
    for sg in (-1, 1):
        P = geo.smooth_path([(-.200 + sg * .012, -.115, zb + .12), (-.203 + sg * .007, -.118, zb + .08), (-.207 - sg * .012, -.120, zb + .02), (-.222 - sg * .016, -.120, zb - .20)], 12)
        k.add(geo.sweep('pince', P, [.0070, .0080, .0085] + [.0065] * 9, 6), plate, 'hips')
    pc, pr = gear.pouch(A([.222, -.05, zb - .06]), (1, -.3, 0), .095, .105, .055)
    k.add(pc, cuir, 'hips'); k.add(pr, m['laiton'], 'hips')
    # une seule épaulière, à gauche, tenue par une sangle
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'l', 3, .126, 1.08, spread=100)):
        bd = {0: {'clavicle_l': .7, 'upperarm_l': .3}, 1: {'clavicle_l': .35, 'upperarm_l': .65}, 2: {'upperarm_l': 1.0}}[i]
        for o, mt in ((ob, plate), (dc.moitie(rv), m['laiton'])):
            k.add(o, mt, lambda P, bd=bd: dict(bd), it=0, den=1.1)
    for n in 'lr':
        g = dc.genouillere(S, n, .070)
        k.add(g, cuir, lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
        k.add(body.wrap_strap(g, J['kn_' + n], (0, 0, 1), 0, 1, .022, .004, (0, 0, 0), 18, .003), cuir, lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
    dc.membres(k, S, {**m, 'manche': lin}, peau, 1.12)
    dc.finir(k, S, clips(S, F))

def clips(S, F):
    H = S.H
    P = dc.Corps(S, 'poing', two=(.34, geo.R('Y', 20)))
    P.extra = F.extra()
    P.tips = ((0, .775, 0, .012), (.14, .715, 0, .012), (-.14, .715, 0, .012), (0, -.29, 0, .02))
    z = S.j['chest'][2]
    W = (A([-.19, -.35, z - .22]), (.56, -.36, .74), (-.1, -1, -.35))
    L = (A([.30, -.24, z - .20]), (0, -1, .1), (.3, -.1, -1))
    m = dc.Gestes(P, W, L, H, feet=((.03, -.11, 0), (-.03, .11, 0)), fyaw=(12, -24), crouch=.030, lean=8, rest={'el_l': (1, .0, -.45), 'el_r': (-1, .10, -.50)})
    out = {'Idle': m.pose(3.2, blinks=(.9, 2.3), ks={'head': [(0, (0, 0, 0)), (1.6, (2, 0, -3))]})}
    out['Walk'] = m.gait(3.2, .60, .47, .095, bob=.014, sway=.014, twist=8, lean=10, arm=.012, drop=.052, roll=2.2, nod=1.3, pitch=(-12, 40))
    m.around(out, (2.8, .56), (3.0, .44), lift=.06, lean=7, arm=.006, drop=.052)
    m.pas_chasses(out, 3.0, .44)
    Wr = (A([-.20, -.35, z - .20]), (.52, -.44, .73), (-.1, -.95, -.45))
    out['Run'] = m.gait(6.4, .52, .30, .16, True, bob=.022, sway=.008, twist=10, lean=17, arm=.022, W=Wr, pitch=(-6, 50), drop=.060, width=.65, roll=2.2, nod=1.5)
    g = [(0, L), (1, L, True)]
    dur, w0, ac = .85, .40, .25
    C = lambda *a, **q: m.coup(dur, w0, ac, *a, g, av=.07, **q)
    out['Swing_Left'] = C((A([-.24, -.30, z + .10]), (-.66, .10, .74), (-.60, -.78, -.18)), (A([-.12, -.46, z + .02]), (.30, -.93, .14), (.95, .26, 0)), (A([-.02, -.46, z - .02]), (.86, -.50, .04), (.50, .86, 0)), (-30, 30), (-4, 10), glisse=(-.12, -.20, -.22))
    out['Swing_Right'] = C((A([.02, -.40, z + .06]), (.72, -.10, .68), (.10, -.98, -.10)), (A([-.12, -.46, z + .02]), (.30, -.93, .14), (-.95, -.26, 0)), (A([-.10, -.45, z - .02]), (-.70, -.71, .04), (-.71, .70, 0)), (28, -30), (2, 8), glisse=(-.12, -.20, -.22), retour=(A([-.17, -.48, z - .08]), (-.05, -.88, .46), (-.60, -.35, -.70)))
    out['Swing_Down'] = C((A([-.13, -.40, z + .46]), (-.05, .55, .83), (0, -.83, .55)), (A([-.14, -.43, z + .20]), (.25, -.83, .50), (0, -.50, -.86)), (A([-.15, -.42, z - .10]), (.30, -.90, -.30), (.05, .28, -.95)), (-12, 10), (-14, 20), glisse=(-.10, -.20, -.22))
    out['Swing_Up'] = C((A([-.10, -.37, z - .15]), (.12, -.74, -.66), (-.10, -.67, .73)), (A([-.13, -.43, z - .02]), (.28, -.95, .05), (0, .05, 1)), (A([-.08, -.44, z + .26]), (.16, -.35, .92), (.0, .92, .35)), (-20, 16), (12, -8), glisse=(-.18, -.20, -.18))
    est = (A([-.27, -.22, z - .04]), (.18, -.97, .10), (0, -.10, -1))
    out['Thrust'] = m.coup(.7, .40, .25, est, (A([-.15, -.41, z + .04]), (.25, -.96, .10), (0, -.10, -1)), (A([-.13, -.47, z + .06]), (.22, -.97, .12), (0, -.12, -1)), (-20, 20), (0, 10), g, jeu=((0, .02, 0), (0, 0, 0)), glisse=(-.10, -.17, -.19), av=.10)
    # Gardes : le manche barre le côté menacé.
    G = {'Left': ((A([.05, -.45, z - .12]), (.10, -.12, .99), (.25, -.96, -.14)), (2, 0, 8)), 'Right': ((A([-.25, -.37, z - .14]), (.06, -.12, .99), (-.15, -.98, -.11)), (2, 0, -10)),
         'Up': ((A([-.18, -.36, z + .34]), (.98, -.05, .16), (0, -.95, -.30)), (-3, 0, 0)), 'Down': ((A([-.18, -.40, z - .24]), (.97, -.10, -.18), (-.1, -.99, 0)), (10, 0, 0))}
    for n, (w, ch) in G.items():
        out['Guard_' + n] = m.pose(1.8, w, None, {'chest': ch, 'hip': (0, .01, -.024), 'head': (-ch[0] * .6, 0, -ch[2] * .7)}, blinks=(.9,), breath=.5, sway=.3, look=1)
    gw = (A([-.10, -.44, z - .10]), (.12, -.14, .98), (0, -.99, -.14))
    ch = (A([-.02, -.47, z - .06]), (.34, -.20, .92), (.1, -.97, -.24))
    out['Parry'] = m.keyed(.35, {'w': [(0, gw), (.14, m.dw(gw, (0, .015, -.005)), True), (.42, ch), (.58, m.dw(ch, (.01, 0, .01)), True), (1, W, True)],
        'chest': [(0, (3, 0, -8)), (.42, (2, 0, 13)), (.6, (2, 0, 14)), (1, (0, 0, 0), True)], 'hip': [(0, (0, .01, -.02)), (.42, (0, -.035, -.02)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 6)), (.42, (0, 0, -10)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.4, (7,)), (1, (0,))]})
    b0 = (A([-.18, -.33, z + .00]), (.97, -.10, .20), (0, -.98, -.2))
    b1 = (A([-.18, -.52, z + .06]), (.97, -.10, .20), (0, -.98, -.2))
    out['Shove'] = m.keyed(.36, {'w': [(0, b0), (.22, b1), (.42, b1, True), (1, W, True)],
        'hip': [(0, (0, .015, -.02)), (.24, (0, -.085, -.035)), (.45, (0, -.085, -.035)), (1, (0, 0, 0), True)], 'spine': [(0, (0, 0, 0)), (.24, (8, 0, 0)), (.45, (8, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.24, (6, 0, 0)), (.45, (6, 0, 0)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 0)), (.24, (-10, 0, 0)), (.45, (-10, 0, 0)), (1, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.24, (30, 0, 0)), (.5, (28, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.2, (9,)), (1, (0,))]})
    m.sur = {'w': [(0, W), (.13, m.dw(W, (-.02, -.03, .09), (-14, 0, 10))), (.4, m.dw(W, (0, -.03, -.03), (8, 0, 5))), (.65, m.dw(W, (0, -.02, -.04), (10, 0, 2))), (1, W, True)]}
    out['Stagger'] = m.stagger(1.0)
    out['Dodge'] = m.esquive(.36, m.dw(W, (.02, -.01, .02), (-4, 0, 0)), L)
    ar = (A([-.23, -.33, z + .06]), (-.42, .04, .90), (-.5, -.80, -.25))
    out['Bow_Draw'] = m.keyed(.72, {'w': [(0, W), (.6, ar), (1, ar, True)], 'slide': [(0, (0,)), (.6, (-.10,)), (1, (-.10,), True)], 'chest': [(0, (0, 0, 0)), (.7, (0, 0, -16)), (1, (0, 0, -16), True)], 'head': [(0, (0, 0, 0)), (.7, (0, 0, 13)), (1, (0, 0, 13), True)]})
    out['Bow_Release'] = m.keyed(.3, {'w': [(0, ar), (1, W, True)], 'slide': [(0, (-.10,)), (1, (0,), True)], 'chest': [(0, (0, 0, -16)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 13)), (1, (0, 0, 0), True)]})
    # L'enclume : le marteau s'abat au sol, impact à 0,42 s.
    q = .42 / .9
    co = dict(hip=(0, -.05, -.150), hipr=(14, 0, 0), spine=(20, 0, 0), chest=(20, 0, 0))
    so = m.monde((A([-.17, -.66, .60]), (.12, -.78, -.61), (0, .61, -.78)), **co)
    ha = (A([-.13, -.39, z + .47]), (-.03, .60, .80), (0, -.80, .60))
    ks = {n: [(0, (0, 0, 0)), (.28, h), (q, co[n]), (q + .14, co[n], True), (.80, A(co[n]) * .45), (1, (0, 0, 0), True)] for n, h in (('hip', (0, .03, .012)), ('hipr', (-3, 0, 0)), ('spine', (-10, 0, 0)), ('chest', (-14, 0, 0)))}
    out['Skill'] = m.keyed(.9, {'w': [(0, W), (.14, m.dw(W, (0, .0, .04), (-10, 0, 0))), (.26, ha), (.31, m.dw(ha, (0, .01, .01), (-4, 0, 0)), True), (q - .06, (A([-.06, -.46, z + .30]), (0, -.70, .71), (0, -.71, -.70))), (q, so), (q + .14, so, True), (1, W, True)],
        'slide': [(0, (0,)), (.32, (-.08,)), (q, (-.18,)), (q + .14, (-.18,)), (1, (0,), True)], **ks,
        'head': [(0, (0, 0, 0)), (.32, (12, 0, 0)), (q, (-22, 0, 0)), (q + .14, (-20, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.3, (5,)), (q, (18,)), (.66, (8,)), (1, (0,))]})
    # Salut : marteau au sol à droite, poing gauche sur le cœur.
    pl = (A([-.36, -.22, z - .26]), (-.10, -.46, -.88), (.1, -.88, .46))
    co_ = (A([.085, -.262, z + .055]), (-.90, -.10, .42), (-.42, -.05, -.90))
    li = [(0, (1,)), (.14, (0,)), (.82, (0,)), (1, (1,), True)]
    out['Salute'] = m.keyed(1.7, {'w': [(0, W), (.26, pl), (.74, pl, True), (1, W, True)], 's': [(0, L), (.12, L), (.34, co_), (.70, co_, True), (.84, L), (1, L)], 'lh': li,
        'hip': [(0, (0, 0, 0)), (.26, (0, .03, .018)), (.76, (0, .03, .018)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.26, (-3, 0, 0)), (.56, (7, 0, 0)), (.70, (6, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.3, (-3, 0, 0)), (.56, (16, 0, 0)), (.70, (15, 0, 0)), (.86, (0, 0, 0)), (1, (0, 0, 0), True)]})
    vh = (A([-.20, -.28, z + .46]), (.90, -.05, .42), (0, -.99, -.10))
    out['Victory'] = m.keyed(2.6, {'w': [(0, W), (.10, m.dw(W, (0, 0, -.03), (6, 0, 0))), (.26, vh), (.38, m.dw(vh, (0, 0, -.07), (2, 0, 0))), (.50, vh), (.62, m.dw(vh, (0, 0, -.06), (2, 0, 0))), (.76, vh), (1, vh, True)],
        'hip': [(0, (0, 0, 0)), (.10, (0, .02, -.03)), (.26, (0, .02, .016)), (.38, (0, .02, -.004)), (.50, (0, .02, .016)), (1, (0, .02, .014), True)],
        'spine': [(0, (0, 0, 0)), (.28, (-6, 0, 0)), (1, (-5, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.28, (-9, 0, 0)), (.38, (-6, 0, 0)), (.50, (-10, 0, 0)), (1, (-7, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.28, (-5, 0, 0)), (.6, (-2, 0, 8)), (1, (-2, 0, -2), True)], 'jaw': [(0, (0,)), (.24, (14,)), (.52, (15,)), (.64, (3,)), (1, (3,), True)], 'lid': [(0, (0,)), (.70, (0,), True), (.73, (1,)), (.76, (0,), True), (1, (0,))]})
    # Défaite : à genou, les deux mains sur le manche planté tête en bas.
    ge = dict(hip=(0, .02, -.262), hipr=(7, 0, -8), spine=(11, 0, 0), chest=(11, 0, 0))
    ap_ = m.monde((A([-.12, -.66, .80]), (.05, .16, -.98), (.10, -.98, -.16)), **ge)
    out['Defeat'] = m.genou(2.4, [(.16, m.dw(W, (0, .0, -.04), (14, 0, 0))), (.42, ap_), (.58, ap_, True), (1, ap_, True)], [(1, L, True)], dos=(11, 0, 0), extra={'slide': [(0, (0,)), (.42, (-.22,)), (1, (-.22,), True)]})
    gi = (A([-.30, -.30, .12 * H + z]), (-.5, -.2, .85), (-.3, -.9, 0))
    m.sur = {'w': [(0, W), (.12, m.dw(W, (-.04, -.02, .04), (-6, 0, 12))), (.36, m.dw(W, (-.08, -.04, -.05), (10, 0, 14))), (.52, m.dw(W, (-.09, -.05, -.03), (6, 0, 16))), (.72, gi), (.85, gi, True), (1, gi, True)]}
    out['Death'] = m.death_front(2.0)
    return out
