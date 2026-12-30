"""Le Rôdeur : décharné, livide, torse nu ; masque de chaux en long soc fendu d'une braise, oreilles scellées au plomb, haillons, lame crochue."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push

A = np.array


def mask():
    """Long soc de chaux, lisse et pâle : une fente droite du front au menton, trois trous d'un seul côté."""
    so = Solid((-.13, -.20, -.27), (.13, .16, .18), .004)
    so.ell((0, 0, .010), (.080, .100, .132), 0)
    so.cone((0, -.082, -.060), (0, -.092, -.205), .046, .013, .045)
    so.cone((0, -.078, .095), (0, -.090, -.10), .016, .026, .05)
    for sx in (-1, 1):   # orbites pleines : deux creux aveugles
        so.ell((sx * .040, -.104, .034), (.023, .017, .016), .016, op='sub')
    so.box((0, .078, 0), (.14, .10, .26), .02, .01, op='sub')
    so.ell((0, .012, -.01), (.072, .092, .122), .004, op='sub')
    so.box((0, -.10, -.012), (.0062, .07, .104), .002, .002, op='sub')
    for i in range(3):
        so.cone((.030 + i * .004, -.14, -.040 - i * .024), (.030 + i * .004, -.03, -.040 - i * .024), .0058, .0058, .002, op='sub')
    ob = so.mesh('masque')
    push(ob, lambda P, N: .0012 * body.NZ(P, 24, 2))
    return decimate(ob, 1900)


def hookblade():
    """Serpe de guerre : soie longue, lame droite puis bec recourbé vers l'avant."""
    h = geo.sweep('poignee', [(0, 0, z) for z in np.linspace(-.12, .10, 12)], [.0150 + .0016 * (i % 2) for i in range(12)], 9, (1.15, .85))
    p = smooth2([(0, .09), (.002, .20), (-.008, .32), (-.006, .44), (.030, .535), (.095, .575), (.150, .545), (.172, .495)], 34)
    w = np.interp(np.linspace(0, 1, 34), [0, .1, .45, .62, .8, .93, 1], [.030, .040, .052, .060, .042, .022, .003])
    b = gear.curved_blade([(q[0], q[1]) for q in p], w, .0046, .003, edge=-1, seed=2)
    sp = geo.plate('talon', [(-.050, .335), (-.022, .30), (-.022, .37)], .006, .001, 1)
    cl = geo.lathe('virole', [(.017, .085), (.022, .090), (.022, .108), (.016, .114)], 12)
    pm = geo.sweep('anneau', [(math.cos(a) * .016, 0, math.sin(a) * .016 - .138) for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)], .0042, 6, up=(0, 1, 0), closed=True)
    return h, b, [sp, cl, pm]


def smooth2(p, n):
    q = geo.smooth_path([(a, b, 0) for a, b in p], n)
    return q[:, :2]


def skel():
    return rig.human(H=1.95, shoulder=.96, hunch=.46, girth=.80, stance=1.05, arm=1.12, neck=1.25, headk=.96)


def sourd_head(k):
    return next(o for o in k.obs if o.name.startswith('crane'))


def build():
    S = skel()
    J = S.j
    k = Kit('f_rodeur', 1024, S, 16500)
    chaux = mats2.wax('chaux', (.66, .61, .52), soot=.50)
    plomb = mats.iron('plomb', (.27, .275, .29), rust=.0, wear=.5, soot=.35, edge=.003, rough=.40)
    plaque = mats.iron('plaque', (.14, .13, .12), rust=.7, wear=1.0, soot=.4, edge=.003)
    lame = mats3.blade('lame', (.40, .40, .41), stain=.4, rust=.4, blood=.55)
    peau = mats2.skin('peau', (.225, .172, .142), age=.9, dirt=.85, red=.5, pallor=.38, scars=1.0)
    noir = mats.cloth('noir', (.050, .042, .038), weave=130, soot=.3, mud=.5, var=.7)
    rouge = mats.cloth('haillon', (.105, .024, .017), weave=120, soot=.45, mud=.5, var=.7)
    bande = mats2.linen('bandes', (.34, .28, .20), soot=.45, blood=.45, mud=.8, band=.034)
    cuir = mats.leather('cuir', (.085, .046, .027), wear=.9, soot=.4, mud=.3, edge=.005)
    corde = mats2.rope('corde', (.26, .20, .12), turns=30)
    feu = sourd.lueur()

    ch = sourd.chair(S, .92, cotes=.0075, tri=4200, to=1.08)
    k.add(ch, peau, rig.UPPER + ['hand_l', 'hand_r'], soft=.22, it=4, keep=True)
    k.add(body.trousers(S, .90, .010, tri=1500, amp=.010, seed=6, to=.55), noir, rig.LOWER)
    # jambes et pieds bandés, plantes de cuir
    bt, so = body.boots(S, .84, top=.25, tri=950, seed=9)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, bande, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.35)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
        for z in (.12, .20):
            c = J['an_' + n] + (J['kn_' + n] - J['an_' + n]) * ((z * S.H - J['an_' + n][2]) / (J['kn_' + n][2] - J['an_' + n][2]))
            k.add(body.wrap_strap(ob, c, (0, 0, 1), 0, 1, .018, .004, (0, .15, 0), 18, .002, .25), cuir, 'shin_' + n)
    # avant-bras bandés, main gauche à griffes de fer
    for n in 'lr':
        k.add(body.fist(S, n, .0155, .98, tri=950, thick=.0005), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .30, 1.0, .040, .002, .003, 7, 14), bande, ['forearm_' + n, 'hand_' + n], it=2)
        k.add(gear.bracer(S, n, .52, .80, .044, .004, .003, 4, 14), cuir if n == 'r' else plaque, 'forearm_' + n)
    M = S.b['weapon_l'].M
    for i, y in enumerate(body.FY):
        p = [(.020, y, -.030), (.046, y, -.026), (.084, y * 1.2, -.030), (.130, y * 1.4, -.056), (.158, y * 1.5, -.092)]
        k.add(geo.xf(geo.sweep('griffe', geo.smooth_path(p, 9), np.linspace(.0072, .0008, 9), 6, (1, .7)), M), plaque, 'hand_l')
    k.add(geo.xf(geo.box('barre', (.024, 0, -.030), (.007, .046, .006), .002, 1), M), plaque, 'hand_l')
    # pagne : long pan rouge devant et derrière, haillon noir autour
    zb = J['hips'][2] + .03 * S.H
    k.add(body.skirt(S, zb + .03, .66, .138, .180, (0, 1), 54, 8, .005, .014, 9, .20, 4, sq=(1, .86), freq=12), noir, body.skirt_bind(S, zb, 1.0), it=3)
    for a0, a1, sd in ((-.075, .075, 2), (.42, .58, 6)):
        k.add(body.skirt(S, zb + .035, .40, .148, .205, (a0, a1), 14, 12, .005, .010, 3, .17, sd, sq=(1, .90), freq=14), rouge, body.skirt_bind(S, zb, 1.0), it=4)
    k.add(gear.rope_coil(ch, (0, J['hips'][1], zb + .03), (0, .04, 1), 3, .0095, off=.017, n=30), corde, 'hips')
    # harnais croisé, et mantelet d'épaules en lanières, court : le dos et les côtes restent visibles
    for tl in ((.70, 0, .70), (-.70, 0, .70)):
        k.add(body.wrap_strap(ch, J['chest'] + A([0, .0, .03]), tl, 0, 1, .026, .005, (0, 0, 0), 34, .004), cuir, ['spine', 'chest'], it=3)
    for z1, ar, seed, tr, r1, m_ in ((1.16, (.16, .84), 3, .34, .225, noir), (1.36, (.10, .90), 7, .15, .215, rouge)):
        k.add(gear.cape(S, z1, ar, .058, r1, 44, 9, tr, seed, waves=8, wave=.012, freq=17), m_, gear.cape_bind(S), it=4)
    # crâne nu, masque de chaux, plomb, braise
    k.add(sourd.crane(S), peau, gear.HOOD_BIND(S), it=4, keep=True)
    m = gear.head_piece(S, mask())
    k.add(m, chaux, 'head', den=1.5, keep=True)
    k.add(sourd.braise(S, (.066, .092, .116)), feu, 'head', keep=True)
    # la braise affleure dans la fente : elle se voit aussi de biais
    k.add(gear.head_piece(S, geo.box('fente', (0, -.079, -.012), (.0085, .011, .098), .002, 1)), feu, 'head', keep=True)
    k.add(sourd.plomb(S, .083, .020, .012, .027), plomb, 'head', keep=True)
    hc = gear.hc(S)[0]
    for z, tl in ((.050, (0, -.12, 0)), (-.045, (0, .20, 0))):
        k.add(body.wrap_strap(sourd_head(k), hc + A([0, 0, z]), (0, 0, 1), .20, .80, .017, .004, tl, 22, .003, closed=False), cuir, 'head')
    # lame crochue
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    h, b, fe = hookblade()
    k.add(geo.xf(h, M), cuir, 'weapon_r')
    k.add(geo.xf(b, M), lame, 'weapon_r', den=1.4, sharp=25, keep=True)
    for o in fe:
        k.add(geo.xf(o, M), plaque, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def clips(S):
    J, H = S.j, S.H
    P = Human(S)
    P.tips = ((0, .56, 0, .02), (.20, .50, 0, .02), (-.20, .50, 0, .02))
    c = J['chest']
    W = (A([-.27, -.24, c[2] - .24]), (.10, -.80, .58), (.0, -.58, -.80))
    L = (A([.25, -.29, c[2] - .15]), (-.45, -.30, .84), (-.1, -.93, -.35))
    m = Moves(P, W, L, H, feet=((.03, -.13, 0), (-.03, .12, 0)), crouch=.034, lean=12)
    out = {'Idle': m.idle(2.4, 1.3, 16)}
    out['Walk'] = m.gait(1.5, .92, .61, .085, bob=.011, sway=.012, twist=9, lean=11, arm=.040, drop=.042, width=.65, roll=2.2, nod=1.4)
    m.around(out, (1.3, .86), (1.2, .62), lift=.07, lean=10, arm=.016, drop=.045)
    Wr = (A([-.30, -.06, c[2] - .20]), (-.25, .62, .55), (-.2, -.7, .7))
    Lr = (A([.27, -.24, c[2] - .14]), (-.2, -.2, .9), (.2, -.9, -.2))
    out['Run'] = m.gait(4.2, .58, .36, .16, True, bob=.018, sway=.006, twist=12, lean=19, arm=.055, W=Wr, Sl=Lr, pitch=(-8, 50), drop=.055, width=.55, roll=2.2, nod=1.5)
    up = (A([-.36, .10, c[2] + .30]), (-.28, .50, .80), (-.1, -.85, .5))
    mid = (A([-.08, -.52, c[2] + .10]), (-.35, -.85, .40), (.92, -.35, .08))
    end = (A([.26, -.36, c[2] - .16]), (.86, -.42, -.10), (.35, .80, -.45))
    lun = {'foot_l': [(0, (0, 0, 0)), (.30, (0, 0, 0), True), (.42, (0, -.13, .07)), (.50, (.01, -.24, 0), True), (.72, (.01, -.24, 0), True), (.86, (0, -.10, .05)), (.96, (0, 0, 0), True)],
           'fr_l': [(0, (0, 0, 0)), (.34, (0, 0, 0)), (.42, (-16, 0, 0)), (.505, (0, 0, 0)), (.72, (0, 0, 0)), (.86, (14, 0, 0)), (.96, (0, 0, 0))],
           'fr_r': [(0, (0, 0, 0)), (.40, (0, 0, 0)), (.52, (38, 0, 0)), (.70, (40, 0, 0)), (.92, (0, 0, 0))]}
    out['Attack_A'] = m.keyed(1.1, {
        'w': [(0, W), (.12, m.dw(W, (0, .01, -.03), (8, 0, 0))), (.32, up), (.42, m.dw(up, (-.01, .02, .015), (-10, 0, -5)), True), (.50, mid), (.57, end), (.68, m.dw(end, (-.0, .03, -.01), (0, 0, 8))), (1, W, True)],
        's': [(0, L), (.36, m.dw(L, (-.02, -.10, .06))), (.55, m.dw(L, (.09, .16, -.04), (0, 0, -20))), (.72, m.dw(L, (.07, .12, -.02))), (1, L, True)],
        'hip': [(0, (0, 0, 0)), (.38, (-.012, .055, -.02)), (.50, (.01, -.13, -.05)), (.60, (.012, -.15, -.07)), (.74, (.01, -.12, -.05)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (-3, 0, -20)), (.52, (3, 0, 18)), (.62, (4, 0, 22)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (-8, 0, -12)), (.52, (4, 0, 12)), (.62, (6, 0, 14)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (-12, 0, -20)), (.52, (4, 0, 18)), (.62, (8, 0, 24)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (10, 0, 40)), (.52, (-8, 0, -28)), (.62, (-12, 0, -36)), (1, (0, 0, 0), True)], **lun})
    # Revers montant, enchaîné par la griffe.
    bk = (A([.22, -.18, c[2] + .06]), (.80, .35, .48), (-.30, -.60, .74))
    md = (A([-.12, -.50, c[2] + .06]), (.10, -.95, .30), (-.98, -.12, .1))
    en = (A([-.48, -.20, c[2] + .16]), (-.80, .05, .60), (-.30, .80, -.5))
    out['Attack_B'] = m.keyed(1.1, {
        'w': [(0, W), (.32, bk), (.42, m.dw(bk, (.02, .02, .0), (0, 0, 6)), True), (.50, md), (.58, en), (.70, m.dw(en, (0, .02, 0), (0, 0, -8))), (1, W, True)],
        's': [(0, L), (.36, m.dw(L, (.02, .16, .06))), (.62, m.dw(L, (-.10, -.12, .08), (0, 0, 20))), (1, L, True)],
        'hip': [(0, (0, 0, 0)), (.38, (.012, .03, -.03)), (.52, (0, -.12, -.05)), (.72, (0, -.11, -.05)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (0, 0, 18)), (.54, (2, 0, -18)), (.64, (2, 0, -22)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (2, 0, 26)), (.54, (2, 0, -22)), (.64, (2, 0, -30)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (-2, 0, -36)), (.54, (-4, 0, 32)), (.64, (-4, 0, 44)), (1, (0, 0, 0), True)], **lun})
    out['Hit'] = m.hit(.45)
    out['Stagger'] = m.stagger(1.4)
    out['Death'] = m.death_back(1.5)
    out['Death_B'] = m.death_side(1.6, .025)
    out['Death_C'] = m.death_front(1.6, .050)
    # Achevé : les mains à la gorge, il tombe à genoux, bascule et se recroqueville.
    J_ = m.knees(.02)
    z = -(J['hips'][2] / H) + .118 + m.cr
    n_ = J['neck']
    th = (A([.055, n_[1] - .175, n_[2] - .015]), (-.80, -.10, .55), (-.30, .75, -.20))
    lo = (A([-.34, -.12, c[2] - .30]), (-.10, -.75, -.60), (-.1, -.55, .80))
    out['Executed'] = m.keyed(1.9, {**J_,
        'hip': J_['hip'][:-1] + [(.52, (-.01, .0, J_['hip'][3][1][2] - .02)), (.68, (.12, .03, z + .07)), (.75, (.17, .03, z)), (.79, (.172, .03, z + .010)), (.85, (.175, .03, z), True), (1, (.175, .03, z), True)],
        'hipr': [(0, (0, 0, 0)), (.08, (-8, 0, -10)), (.30, (6, 0, 0)), (.54, (2, 8, 4)), (.68, (4, 50, 6)), (.76, (4, 78, 4)), (.85, (4, 76, 4), True), (1, (4, 76, 4), True)],
        'spine': [(0, (0, 0, 0)), (.08, (-16, 0, -8)), (.32, (12, 0, 0)), (.54, (6, -6, 0)), (.70, (14, -6, 0)), (.86, (20, 0, 0), True), (1, (20, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.07, (-20, 0, -14)), (.32, (14, 0, 0)), (.50, (-2, -8, 0)), (.70, (12, -10, 0)), (.86, (20, 0, 0), True), (1, (20, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.05, (10, 0, 8)), (.14, (-30, 0, -14)), (.34, (4, 0, 0)), (.48, (-26, -6, 0)), (.60, (-10, -14, 0)), (.76, (4, 18, 0)), (.86, (14, 10, 0), True), (1, (14, 10, 0), True)],
        'w': [(0, W), (.10, m.dw(W, (-.05, .03, .08), (-16, 0, 16))), (.30, lo), (.60, m.dw(lo, (.03, -.04, .02))), (.78, (A([-.05, -.46, c[2] - .10]), (.10, -.80, .30), (-.30, -.50, -.60))), (1, (A([-.05, -.46, c[2] - .10]), (.10, -.80, .30), (-.30, -.50, -.60)), True)],
        's': [(0, L), (.09, m.dw(L, (.04, -.02, .06))), (.20, th), (.60, th), (.82, m.dw(th, (.03, -.03, -.05))), (1, m.dw(th, (.03, -.03, -.05)), True)],
        'foot_l': J_['foot_l'] + [(.58, (.01, .30, 0), True), (.80, (-.03, .06, .02), True), (1, (-.03, .06, .02), True)],
        'foot_r': J_['foot_r'] + [(.58, (0, .18, 0), True), (.80, (.0, .05, .05), True), (1, (0, .05, .05), True)],
        'fr_l': J_['fr_l'] + [(.58, (74, 0, 0)), (.80, (30, 66, 6), True), (1, (30, 66, 6), True)],
        'fr_r': J_['fr_r'] + [(.58, (74, 0, 0)), (.80, (30, 62, 6), True), (1, (30, 62, 6), True)]})
    # Il ne se bat plus : la lame pend, pointe au sol, la main gauche ouverte, la tête basse.
    dn = (A([-.33, -.10, c[2] - .47]), (-.05, -.42, -.90), (-.1, -.90, .42))
    op = (A([.32, -.14, c[2] - .44]), (.05, -.45, -.89), (.5, -.80, .35))
    out['Yield'] = m.keyed(3.6, {
        'w': [(0, dn), (.5, m.dw(dn, (0, 0, .008))), (1, dn)], 's': [(0, op), (.5, m.dw(op, (0, 0, .010))), (1, op)],
        'hip': [(0, (0, 0, 0)), (.5, (.008, 0, -.004)), (1, (0, 0, 0))],
        'spine': [(0, (3, 0, 0)), (.5, (4.4, 0, 0)), (1, (3, 0, 0))], 'chest': [(0, (7, 0, 0)), (.45, (4.5, 0, 0)), (1, (7, 0, 0))],
        'head': [(0, (22, 0, -4)), (.4, (19, 0, 0)), (.7, (23, 0, 4)), (1, (22, 0, -4))]}, loop=True)
    # Il refait une garde : la lame en travers, devant le masque, la main gauche au plat.
    gw = (A([-.22, -.40, c[2] + .27]), (.94, -.12, .30), (0, -.55, .83))
    gl = (A([.24, -.40, c[2] + .32]), (-.35, -.45, .82), (.1, -.90, -.42))
    out['Parry'] = m.keyed(1.2, {
        'w': [(0, W), (.22, gw, True), (.66, m.dw(gw, (0, .012, -.008))), (1, W, True)], 's': [(0, L), (.24, gl, True), (.66, m.dw(gl, (0, .012, -.008))), (1, L, True)],
        'hip': [(0, (0, 0, 0)), (.24, (0, .02, -.05)), (.66, (0, .02, -.045)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.24, (-6, 0, 0)), (.66, (-5, 0, 0)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 0)), (.24, (-4, 0, 0)), (.66, (-4, 0, 0)), (1, (0, 0, 0), True)]})
    # Assis dans la neige, les genoux relevés : la main gauche sur le genou, la lame posée à plat à côté de lui. Il respire, et sa tête suit quelque chose.
    z = -(J['hips'][2] / H) + .092 + m.cr
    ld = (A([-.40, -.16, c[2] - .44]), (.10, -.86, -.50), (-.98, -.10, -.05))
    kn = (A([.20, -.50, c[2] + .07]), (-.05, -.80, -.60), (.10, -.60, .80))
    still = lambda v: [(0, v, True), (1, v, True)]
    out['Sit'] = m.keyed(4.8, {
        'w': still(ld), 's': [(0, kn), (.5, m.dw(kn, (0, 0, .004))), (1, kn)], 'kn': still((1.6,)), 'cheville': still((-34, 50)),
        'hip': still((0, .10, z)), 'hipr': still((-10, 0, 0)), 'foot_l': still((.02, -.17, 0)), 'foot_r': still((-.02, -.33, 0)), 'fr_l': still((0, 0, 4)), 'fr_r': still((0, 0, -4)),
        'spine': [(0, (9, 0, 0)), (.45, (7.5, 0, 0)), (1, (9, 0, 0))], 'chest': [(0, (9, 0, 0)), (.5, (6, 0, 0)), (1, (9, 0, 0))],
        'head': [(0, (16, 0, -6)), (.3, (13, 0, -3)), (.62, (18, 0, 8)), (1, (16, 0, -6))]}, loop=True)
    out['Entrance'] = m.rally(4.2, .58, 3, (A([-.50, -.10, c[2] + .30]), (-.35, -.10, .92), (-.1, -.98, -.1)), (A([.50, -.16, c[2] + .22]), (.20, -.30, .92), (.35, -.90, -.2)), 22, duty=.36, lift=.16, run=True, bob=.018, sway=.006, twist=12, lean=19, arm=.055, W=Wr, Sl=Lr, pitch=(-8, 50), drop=.055, width=.55, roll=2.2, nod=1.5)
    return out
