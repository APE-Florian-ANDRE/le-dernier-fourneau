"""L'Arbalétrier : échassier sec en longue toile cirée claire, couvercle de creuset rabattu sur un masque de tôle à gros œil de verre ardent, gerbe de traits dans le dos."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push
from lib.rig import unit
from lib.solve import about

A = np.array
UP = 30.5  # angle entre les phalanges de la main droite et le dessus de l'arbalète


def mask():
    """Tôle lisse sans bouche : un seul œil énorme, tube de visée vissé, fente d'aération sous le menton."""
    so = Solid((-.13, -.21, -.20), (.13, .15, .17), .004)
    so.ell((0, 0, 0), (.080, .100, .128), 0)
    so.cone((-.022, -.060, .012), (-.022, -.128, .012), .046, .043, .008)
    so.cone((-.022, -.120, .012), (-.022, -.140, .012), .049, .049, .003)
    so.cone((0, -.075, -.075), (0, -.080, -.135), .040, .024, .03)
    so.box((.052, -.082, .012), (.022, .012, .006), .003, .006, rot=geo.R('Z', 28))
    so.box((0, .078, 0), (.14, .10, .20), .02, .01, op='sub')
    so.ell((0, .012, -.01), (.072, .092, .122), .004, op='sub')
    so.cone((-.022, -.03, .012), (-.022, -.20, .012), .034, .036, .002, op='sub')
    for i in range(4):
        so.box((.004, -.115, -.078 - i * .013), (.022 - i * .003, .03, .0030), .001, .001, op='sub')
    ob = so.mesh('masque')
    push(ob, lambda P, N: .0011 * body.NZ(P, 24, 2))
    return decimate(ob, 1800)


def crossbow():
    """Visée +Z, dessus +X (repère d'arme), arc selon Y. Renvoie les pièces par matière et la noix (corde)."""
    st = geo.box('fut', (.0, 0, .10), (.021, .019, .38), .006, 2, taper=(1.0, .85))
    bt = geo.box('crosse', (-.022, 0, -.33), (.045, .021, .085), .010, 2, taper=(.62, .9))
    rail = geo.box('rail', (.023, 0, .24), (.004, .010, .235), .0015, 1)
    t = np.linspace(-1, 1, 23)
    p = np.stack([.012 + 0 * t, t * .33, .455 - .115 * t ** 2 - .02 * np.abs(t) ** 6], 1)
    prod = geo.sweep('arc', p, .0205 * (1 - .52 * np.abs(t) ** 1.5), 8, (1.05, .52), up=(1, 0, 0), power=3)
    tips = [geo.lathe('poupee', [(.011, .008), (.012, 0), (.011, .012)], 8) for _ in (0, 1)]
    for o, s in zip(tips, (0, -1)):
        geo.xf(o, geo.M4(geo.R('Y', 90), p[s]))
    band = [geo.box('bride', (.004, 0, z), (.030, .026, .010), .003, 1) for z in (.452, .405, .02, -.19)]
    stir = geo.sweep('etrier', geo.smooth_path([(-.005, -.035, .47), (-.005, -.045, .52), (-.005, 0, .555), (-.005, .045, .52), (-.005, .035, .47)], 15), .0055, 6)
    wheel = geo.xf(geo.lathe('noix', [(.022, -.013), (.026, -.009), (.026, .009), (.022, .013)], 14), geo.M4(geo.R('X', 90), (.020, 0, .055)))
    trig = geo.sweep('detente', geo.smooth_path([(-.02, 0, .02), (-.055, 0, .0), (-.062, 0, -.09)], 9), .0055, 6)
    crank = [geo.xf(geo.lathe('treuil', [(.018, -.045), (.020, -.040), (.020, .040), (.018, .045)], 12), geo.M4(geo.R('X', 90), (-.005, 0, -.13)))]
    crank += [geo.sweep('manivelle', geo.smooth_path([(-.005, s * .05, -.13), (.05, s * .058, -.13), (.055, s * .10, -.13)], 9), .0055, 6) for s in (-1, 1)]
    yn = .062  # corde armée, au contact de la noix
    e0, e1 = p[0], p[-1]
    n0 = A([.030, 0, yn])
    string = geo.sweep('corde', [e0 + (n0 - e0) * k for k in np.linspace(0, 1, 7)] + [e1 + (n0 - e1) * k for k in np.linspace(1, 0, 7)[1:]], .0032, 6)
    bolt = geo.join([geo.sweep('trait', [(.036, 0, .065), (.036, 0, .42)], .0052, 7),
                     geo.xf(geo.lathe('fer', [(.0052, 0), (.0115, .016), (.0095, .022), (.0004, .062)], 7), geo.M4(p=(.036, 0, .418))),
                     *[geo.xf(geo.plate('penne', [(0, .0), (.017, .008), (.017, .05), (0, .07)], .0012), geo.M4(geo.R('Z', a), (.036, 0, .075))) for a in (0, 130, 230)]])
    return [st, bt], [rail, prod, *tips, *band, stir, wheel, trig, *crank], string, bolt


def skel():
    S = rig.human(H=1.96, shoulder=.94, hunch=.30, girth=.82, stance=1.0, leg=1.05, neck=1.15)
    J = S.j
    Rw = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90)) @ geo.M4(geo.R('Z', UP))
    nut = (Rw @ A([.03, 0, .062, 1]))[:3]
    S.add('corde', 'weapon_r', nut, nut + A([0, -.05, 0]))
    S.add('trait', 'weapon_r', nut + A([0, -.05, 0]), nut + A([0, -.15, 0]))
    return S


def build():
    S = skel()
    J = S.j
    Rw = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90)) @ geo.M4(geo.R('Z', UP))
    k = Kit('f_arbaletrier', 1024, S, 17000)
    fonte = mats.iron('fonte', (.14, .135, .13), rust=.35, wear=1.1, soot=.4, edge=.004, rough=.45)
    plaque = mats.iron('plaque', (.12, .112, .105), rust=.6, wear=1.2, soot=.4, edge=.003)
    manteau = mats.cloth('manteau', (.180, .165, .125), weave=130, twill=True, soot=.35, mud=1.0, var=.55)
    doubl = mats.cloth('toile', (.060, .050, .042), weave=120, soot=.5, mud=.5)
    cuir = mats.leather('cuir', (.052, .029, .018), wear=.8, soot=.45, mud=.3, edge=.005)
    bottes = mats.leather('bottes', (.040, .027, .020), wear=.8, soot=.4, mud=1.0, edge=.005)
    bois = mats.wood('fut', (.12, .062, .030), soot=.4, wear=1.0, edge=.004)
    plume = mats2.feather('plume', (.32, .29, .25))
    corde = mats2.rope('corde', (.26, .21, .14), turns=60)
    pale = mats.iron('tole', (.30, .29, .27), rust=.30, wear=1.0, soot=.40, edge=.004, rough=.42)
    feu = sourd.lueur(hot=(1.0, .50, .10), scale=.7)

    sh = body.shirt(S, .98, .020, to=.93, tri=2700, amp=.008, seed=11)
    k.add(sh, manteau, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .95, .012, tri=1200, seed=5), doubl, rig.LOWER)
    bt, so = body.boots(S, .92, top=.25, tri=800)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, bottes, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, bottes, ['foot_' + n, 'toe_' + n], it=2)
    zb = J['hips'][2] + .055 * S.H
    # manteau fendu devant et derrière, ourlet usé
    for a0, a1, sd in ((.025, .49, 3), (.51, .975, 9)):
        pan = body.skirt(S, zb + .02, .27, .150, .262, (a0, a1), 34, 13, .008, .022, 7, .12, sd, sq=(1, .86), flare=1.15, freq=10)
        k.add(pan, manteau, body.skirt_bind(S, zb, 1.05), it=4)
    b = gear.belt(S, sh, zb + .01, .048, .007, (0, .02, 0), off=.012)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], plaque, 'hips')
    # rabats du manteau et rangée de fermoirs
    for sx in (-1, 1):
        bb = gear.bib(S, sh, zb + .02, J['neck'][2] - .035, .055, .085, .006, .006, 7, 10)
        k.add(geo.xf(bb, geo.M4(p=(sx * .046, .004 * (sx > 0), 0))), manteau, ['hips', 'spine', 'chest'])
    t = body.bvh(sh)
    for i in range(5):
        h = body.onto(t, (.0, -1, zb + .07 + i * .072), (0, 1, 0), .016)
        k.add(geo.box('fermoir', h[0], (.030, .004, .008), .002, 1), plaque, ['spine', 'chest'], it=0)
    # col montant
    H = S.H
    u = np.linspace(.045, .955, 34)
    rows = []
    for q, r in ((0, .082), (.35, .080), (.7, .096), (1, .112)):
        a = u * 2 * math.pi
        top = .010 * np.sin(a * 5) + .03 * np.cos(a) * -q
        c0 = J['neck'] + A([0, .012, .005])
        rows.append(np.stack([c0[0] + np.sin(a) * r * H / 1.8 * 1.05, c0[1] - np.cos(a) * r * H / 1.8, c0[2] - .02 + q * .115 + top * q], 1))
    k.add(geo.outward(geo.grid('col', A(rows), thick=.007)), manteau, lambda P: {'chest': np.clip(1 - (P[:, 2] - J['neck'][2]) / .10, .35, 1), 'neck': np.clip((P[:, 2] - J['neck'][2]) / .10, 0, .65)}, it=2)
    # collet court de cuir
    k.add(gear.cape(S, J['chest'][2] + .02, (.08, .92), .062, .222, 44, 8, .05, 5, waves=6, wave=.006, freq=8), cuir, gear.cape_bind(S), it=4)
    for n in 'lr':
        k.add(body.fist(S, n, .0205, 1.02, tri=950, thick=.0022, cuff=.008), cuir, 'hand_' + n)
        k.add(gear.bracer(S, n, .40, 1.0, .046, .004, .006, 5, 14), cuir, 'forearm_' + n)
    # tête : cagoule, masque, couvercle de creuset
    hd = gear.hood(S, True, .001, .02, tri=900, shoulders=0, open_=1.16)
    k.add(hd, doubl, gear.HOOD_BIND(S), it=4)
    m = gear.head_piece(S, mask())
    k.add(m, pale, 'head', den=1.5, keep=True)
    lens = gear.head_piece(S, geo.xf(geo.lathe('lunette', [(.036, -.004), (.034, .006), (.022, .014), (.0004, .018)], 20), geo.look((-.022, -.112, .012), (0, -1, 0))))
    k.add(lens, feu, 'head', keep=True)
    k.add(sourd.braise(S, (.060, .070, .100), at=(0, -.004, -.010)), feu, 'head', keep=True)
    k.add(body.studs(m, gear.head_rays(S, [(.058, None, .062), (-.058, None, .062), (.058, None, -.055), (-.058, None, -.055), (.016, None, .022), (.056, None, .022), (.0, None, .088)]), .0062, 6), plaque, 'head')
    k.add(body.studs(m, gear.head_rays(S, [(-.022 + .044 * math.cos(a), None, .012 + .044 * math.sin(a)) for a in np.linspace(0, 6.28, 8, endpoint=False)]), .0048, 5), plaque, 'head')
    w = lambda P: P + np.stack([0 * P[..., 0], 0 * P[..., 0], .010 * body.NZ(P.astype(np.float32), 9, 2)], -1)
    hat = geo.lathe('couvercle', [(.075, .070), (.150, .066), (.208, .046), (.216, .044), (.217, .052), (.208, .058), (.150, .080), (.096, .092), (.084, .100), (.080, .130), (.066, .140), (.020, .143), (.018, .160), (.034, .166), (.034, .176), (.012, .182), (.0005, .183)], 32, wob=w)
    k.add(gear.head_piece(S, geo.xf(hat, geo.M4(geo.R('X', 1) @ geo.R('Y', -9), (0, .016, .030)) @ np.diag([1.12, 1.12, 1.0, 1.0]))), fonte, 'head', den=1.1, keep=True)
    hb = body.bvh(k.obs[-1])
    c = gear.hc(S)[0]
    rv = [body.onto(hb, c + A([math.sin(a) * .185, -math.cos(a) * .185, .5]), (0, 0, -1)) for a in np.linspace(0, 6.28, 12, endpoint=False)]
    k.add(geo.rivets([q[0] for q in rv if q], [q[1] for q in rv if q], .0085, 6), plaque, 'head')
    # carquois au creux des reins, traits empennés
    Q = geo.look(J['chest'] + A([-.02, .195, .05]), (-.50, .12, .86), (0, 1, 0))
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    sq = lambda v: np.sign(v) * np.abs(v) ** .6
    qv = geo.outward(geo.grid('carquois', A([np.stack([sq(np.cos(a)) * .045 * s, sq(np.sin(a)) * .075 * s, 0 * a + z], 1) for z, s in ((-.20, .86), (-.19, .95), (.10, 1.0), (.13, 1.06), (.14, 1.06))]), True, cap=(True, True)))
    k.add(geo.xf(qv, Q), cuir, ['chest', 'spine'], it=2)
    for i in range(9):
        x, y = (-.020 + .040 * (i % 2)), -.058 + .0145 * i
        o = [geo.sweep('fut', [(x, y, .10), (x * 2.2, y * 2.3, .34 + .022 * (i % 3))], .0048, 6)]
        o += [geo.xf(geo.plate('penne', [(0, 0), (.022, .010), (.022, .06), (0, .075)], .0012), geo.M4(geo.R('Z', a + i * 40), (x * 2.0, y * 2.05, .275 + .022 * (i % 3)))) for a in (0, 120, 240)]
        k.add(geo.xf(o[0], Q), bois, 'chest')
        k.add([geo.xf(q, Q) for q in o[1:]], plume, 'chest')
    k.add(body.wrap_strap(sh, J['chest'] + A([0, .02, .03]), (-.62, .05, .78), 0, 1, .034, .006, (0, 0, 0), 32, .012), cuir, ['spine', 'chest', 'clavicle_r'], it=3)
    pc, pr = gear.pouch(A([.165, -.09, zb - .05]), (1, -.5, 0), .08, .09, .05)
    k.add(pc, cuir, 'hips'); k.add(pr, plaque, 'hips')
    wo, me, st, bo = crossbow()
    for o in wo:
        k.add(geo.xf(o, Rw), bois, 'weapon_r')
    for o in me:
        k.add(geo.xf(o, Rw), plaque, 'weapon_r')
    c3 = (Rw @ A([.03, 0, .062, 1]))[:3]
    k.add(geo.xf(st, Rw), corde, lambda P: {'corde': _mid(P, c3, Rw), 'weapon_r': 1 - _mid(P, c3, Rw)}, it=0)
    k.add(geo.xf(bo, Rw), plume, 'trait')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def _mid(P, c, Rw):
    """1 au centre de la corde, 0 aux poupées."""
    return np.clip(1 - np.abs((P - c) @ Rw[:3, 1]) / .33, 0, 1)


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(.27, geo.R('Y', 50)))
    P.tips = ((0, .50, 0, .05),)
    aim0 = S.b['weapon_r'].M[:3, 1]
    P.extra = {'corde': lambda D, c: D['weapon_r'] @ about((0, 0, 0), np.eye(3), aim0 * .27 * float(c.get('tir', [0])[0])),
               'trait': lambda D, c: D['weapon_r'] @ about((0, 0, 0), np.eye(3), S.b['weapon_r'].M[:3, 0] * -.05 * float(c.get('vide', [0])[0]) - aim0 * .10 * float(c.get('vide', [0])[0]))}
    c = J['chest']
    W = (A([-.10, -.30, c[2] - .13]), (.52, -.80, -.12), (.42, .12, .90))
    L = (A([.28, -.25, c[2] - .15]), (0, -1, .1), (.3, -.2, -1))
    m = Moves(P, W, L, H, feet=((.02, -.12, 0), (-.03, .11, 0)), crouch=.016, lean=5)
    out = {'Idle': m.idle(3.4, .9, 12)}
    out['Walk'] = m.gait(1.5, 1.0, .63, .075, bob=.010, sway=.010, twist=7, lean=6, arm=.010, roll=2.0, nod=1.2, pitch=(-13, 32))
    m.around(out, (1.2, .98), (.9, .72), lean=5, arm=.006)
    Wr = (A([-.12, -.26, c[2] - .08]), (.62, -.55, .50), (.20, .60, .75))
    out['Run'] = m.gait(3.8, .66, .38, .145, True, bob=.017, sway=.006, twist=9, lean=15, arm=.014, W=Wr, pitch=(-8, 46), drop=.04, roll=2.0, nod=1.5)
    sh = (A([-.105, -.27, c[2] + .195]), (.06, -1, .03), (.50, .05, .86))
    aim = (A([-.105, -.27, c[2] + .200]), (.05, -1, -.02), (.50, .0, .86))
    kick = (A([-.105, -.185, c[2] + .225]), (.05, -.96, .22), (.50, .20, .84))
    down = (A([-.06, -.34, c[2] - .20]), (.10, -.55, -.83), (.45, -.70, .50))
    # Mise en joue, visée tenue, tir exactement à la moitié, réarmement de la corde.
    out['Attack_B'] = m.keyed(1.8, {
        'w': [(0, W), (.13, sh), (.20, m.dw(aim, (0, .004, .004), (1.5, 0, 0))), (.32, aim), (.495, m.dw(aim, (0, .003, 0)), True), (.525, kick), (.60, m.dw(aim, (0, .01, -.01), (-3, 0, 0))), (.70, down), (.80, m.dw(down, (0, .0, .05), (3, 0, 0))), (.88, m.dw(down, (0, 0, .01))), (1, W, True)],
        'tir': [(0, (0,)), (.497, (0,), True), (.505, (1,), True), (.72, (1,), True), (.86, (0,), True), (1, (0,))],
        'vide': [(0, (0,)), (.497, (0,), True), (.503, (1,), True), (.88, (1,), True), (.95, (0,), True), (1, (0,))],
        'slide': [(0, (0,)), (.70, (0,)), (.76, (-.14,)), (.88, (-.25,)), (1, (0,))],
        'hip': [(0, (0, 0, 0)), (.20, (0, .02, -.02)), (.49, (0, .015, -.022)), (.53, (0, .05, -.018)), (.70, (0, 0, -.03)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.20, (0, 0, -16)), (.50, (0, 0, -16)), (.70, (0, 0, 0)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.20, (-3, 0, 4)), (.50, (-3, 0, 4)), (.53, (-8, 0, 0)), (.72, (12, 0, 0)), (.88, (13, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.20, (-3, 0, 12)), (.50, (-3, 0, 12)), (.53, (-10, 0, 4)), (.72, (16, 0, 0)), (.88, (16, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.20, (6, -12, 0)), (.50, (6, -12, 0)), (.54, (-6, -6, 0)), (.72, (4, 0, 0)), (1, (0, 0, 0), True)],
        'foot_r': [(0, (0, 0, 0)), (.08, (0, .03, .03)), (.16, (-.02, .07, 0), True), (.86, (-.02, .07, 0), True), (.93, (0, .03, .03)), (1, (0, 0, 0), True)],
        'el_r': [(0, (-.55, .45, -.75)), (.2, (-.85, .35, -.40)), (.5, (-.85, .35, -.40)), (.72, (-.55, .45, -.75)), (1, (-.55, .45, -.75))]})
    # Coup de crosse montant de droite à gauche.
    bk = (A([-.24, .0, c[2] - .10]), (.35, -.35, .87), (.30, .92, .25))
    ht = (A([-.05, -.42, c[2] + .10]), (-.55, .55, .62), (.80, .20, .56))
    fo = (A([.10, -.40, c[2] + .16]), (-.80, .30, .52), (.55, .10, .83))
    out['Attack_A'] = m.keyed(1.2, {
        'w': [(0, W), (.30, bk), (.42, m.dw(bk, (-.02, .03, 0), (-4, 0, -4)), True), (.50, ht), (.58, fo), (.70, m.dw(fo, (0, .02, 0))), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.38, (-.01, .04, -.03)), (.50, (.01, -.09, -.03)), (.70, (.01, -.09, -.03)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (0, 0, -20)), (.52, (2, 0, 14)), (.62, (2, 0, 18)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (0, 0, -14)), (.52, (6, 0, 12)), (.62, (6, 0, 14)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (-2, 0, -22)), (.52, (8, 0, 18)), (.62, (8, 0, 24)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (0, 0, 42)), (.52, (-6, 0, -28)), (.62, (-6, 0, -36)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.34, (0, 0, 0), True), (.43, (0, -.08, .06)), (.50, (0, -.15, 0), True), (.74, (0, -.15, 0), True), (.86, (0, -.06, .04)), (.96, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.54, (26, 0, 0)), (.70, (26, 0, 0)), (.9, (0, 0, 0))]})
    out['Hit'] = m.hit(.5)
    out['Stagger'] = m.stagger(1.5)
    out['Death'] = m.death_back(1.6)
    out['Death_B'] = m.death_side(1.7, .025)
    out['Death_C'] = m.death_front(1.7, .050)
    # Achevé : il recule, tombe assis, l'arbalète sur les genoux, et son chapeau s'incline.
    z = -(J['hips'][2] / H) + .072 + m.cr
    lap = (A([-.20, -.36, c[2] - .30]), (.70, -.66, .10), (.30, .30, .90))
    lh = (A([.36, -.06, c[2] - .44]), (.10, -.60, -.75), (-.1, -.75, .6))
    out['Executed'] = m.keyed(1.9, {
        'hip': [(0, (0, 0, 0)), (.10, (0, .05, -.01)), (.26, (.01, .13, -.10)), (.40, (.01, .20, z * .72)), (.48, (.01, .235, z)), (.53, (.01, .24, z + .016)), (.59, (.01, .24, z), True), (1, (.01, .24, z), True)],
        'hipr': [(0, (0, 0, 0)), (.10, (-8, 0, 6)), (.28, (14, 0, 0)), (.48, (-12, 0, 0)), (.60, (-14, 0, 0), True), (1, (-14, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.09, (-14, 0, 8)), (.28, (14, 0, 0)), (.48, (6, 0, 0)), (.54, (16, 0, 0)), (.64, (4, 0, 0)), (.82, (26, 3, 0), True), (1, (26, 3, 0), True)],
        'chest': [(0, (0, 0, 0)), (.08, (-18, 0, 12)), (.28, (14, 0, 0)), (.48, (4, 0, 0)), (.54, (16, 0, 0)), (.64, (2, 0, 0)), (.82, (26, 4, -3)), (.88, (24, 4, -3), True), (1, (24, 4, -3), True)],
        'head': [(0, (0, 0, 0)), (.06, (12, 0, 0)), (.15, (-24, 0, 10)), (.34, (12, 0, 0)), (.49, (22, 0, 0)), (.64, (-22, 4, 0)), (.83, (30, 8, 4)), (.89, (24, 9, 4)), (.95, (27, 9, 4), True), (1, (27, 9, 4), True)],
        'w': [(0, W), (.10, m.dw(W, (-.04, .02, .08), (-16, 0, 12))), (.34, m.dw(W, (-.04, -.02, -.06), (6, 0, 0))), (.52, lap), (.82, m.dw(lap, (.02, -.03, -.02)), True), (1, m.dw(lap, (.02, -.03, -.02)), True)],
        's': [(0, L), (.12, m.dw(L, (.06, 0, .08))), (.32, m.dw(L, (.10, .10, -.10))), (.50, lh), (.82, m.dw(lh, (-.02, -.10, .06)), True), (1, m.dw(lh, (-.02, -.10, .06)), True)],
        'lh': [(0, (1,)), (.10, (.8,)), (.24, (0,)), (1, (0,))],
        'el_l': [(0, (.55, .45, -.75)), (1, (.55, .45, -.75))],
        'foot_r': [(0, (0, 0, 0)), (.08, (0, .05, .04)), (.17, (0, .11, 0), True), (.36, (0, .11, 0), True), (.50, (-.01, -.05, .06)), (.60, (-.03, -.12, 0), True), (1, (-.03, -.12, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.18, (0, 0, 0), True), (.25, (0, .06, .04)), (.33, (0, .12, 0), True), (.40, (.01, .08, .02)), (.52, (.03, -.10, .04)), (.62, (.04, -.19, 0), True), (1, (.04, -.19, 0), True)],
        'kn': [(0, (0,)), (.24, (0,)), (.40, (2,)), (1, (3,))],
        'fr_r': [(0, (0, 0, 0)), (.40, (0, 0, 0)), (.60, (0, 0, -8)), (1, (0, 0, -8))],
        'fr_l': [(0, (0, 0, 0)), (.40, (0, 0, 0)), (.62, (-34, 0, 14)), (1, (-34, 0, 14))]})
    out['Entrance'] = m.rally(3.8, .66, 2, (A([-.16, -.30, c[2] + .16]), (.35, -.55, .76), (.45, -.40, .60)), None, 17, duty=.38, lift=.145, run=True, bob=.017, sway=.006, twist=9, lean=15, arm=.014, W=Wr, pitch=(-8, 46), drop=.04, roll=2.0, nod=1.5)
    return out
