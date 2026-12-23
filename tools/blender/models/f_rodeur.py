"""Le Rôdeur : maigre et voûté, capuchon pointu, cape en lanières, masque en soc étroit, lame crochue."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3, gear, body, rig
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push

A = np.array


def mask():
    """Soc de fonte : une arête, deux pans, cinq fentes obliques d'un seul côté de l'arête et un œil bouché."""
    so = Solid((-.13, -.20, -.21), (.13, .16, .17), .004)
    so.ell((0, 0, .01), (.079, .100, .124), 0)
    so.cone((0, -.118, -.150), (0, -.088, .085), .012, .020, .055)
    so.cone((0, -.105, -.02), (0, -.080, .115), .016, .010, .03)
    so.box((0, .085, 0), (.14, .10, .20), .02, .01, op='sub')
    so.ell((0, .012, -.01), (.072, .094, .122), .004, op='sub')
    for i in range(4):
        so.box((-.036, -.10, .018 - i * .026), (.019 - i * .002, .06, .0042), .002, .002, rot=geo.R('Y', -24), op='sub')
    so.box((.040, -.10, .024), (.020, .06, .0050), .002, .002, rot=geo.R('Y', 12), op='sub')
    ob = so.mesh('masque')
    push(ob, lambda P, N: .0013 * body.NZ(P, 24, 2))
    return decimate(ob, 1700)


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
    return rig.human(H=1.95, shoulder=.98, hunch=.70, girth=.84, stance=1.15, arm=1.07)


def build():
    S = skel()
    J = S.j
    k = Kit('f_rodeur', 1024, S, 15500)
    fonte = mats.iron('fonte', (.175, .165, .155), rust=.40, wear=1.3, soot=.35, edge=.004, rough=.42)
    plaque = mats.iron('plaque', (.14, .13, .12), rust=.7, wear=1.0, soot=.4, edge=.003)
    lame = mats3.blade('lame', (.36, .36, .37), stain=.5, rust=.4, blood=.55)
    noir = mats.cloth('noir', (.036, .033, .034), weave=130, soot=.35, mud=.5, var=.6)
    toile = mats.cloth('toile', (.085, .070, .054), weave=120, soot=.5, mud=.6, blood=.2)
    bande = mats2.linen('bandes', (.25, .205, .145), soot=.6, blood=.45, mud=.9, band=.034)
    cuir = mats.leather('cuir', (.060, .034, .021), wear=.9, soot=.4, mud=.3, edge=.005)
    corde = mats2.rope('corde', (.20, .15, .09), turns=30)

    sh = body.shirt(S, .92, .012, to=.10, tri=2000, amp=.011, seed=4)
    k.add(sh, toile, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .92, .012, tri=1500, amp=.009, seed=6, to=.55), noir, rig.LOWER)
    # jambes et pieds bandés
    bt, so = body.boots(S, .84, top=.27, tri=900, seed=9)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, bande, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
        for z in (.10, .19):
            c = J['an_' + n] + (J['kn_' + n] - J['an_' + n]) * ((z * S.H - J['an_' + n][2]) / (J['kn_' + n][2] - J['an_' + n][2]))
            k.add(body.wrap_strap(ob, c, (0, 0, 1), 0, 1, .018, .004, (0, .15, 0), 18, .002, .25), cuir, 'shin_' + n)
    # bras : bandes, main gauche à griffes de fer
    for n in 'lr':
        so = Solid(np.minimum(J['sh_' + n], J['wr_' + n]) - .09, np.maximum(J['sh_' + n], J['wr_' + n]) + .09, .0065)
        body.arms(so, S, .92, .003, 1.14, side=n)
        ar = so.mesh('bras')
        decimate(ar, 900)
        body.dominant_uv(ar, S, ['upperarm_' + n, 'forearm_' + n])
        k.add(ar, bande, ['clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4)
        k.add(body.fist(S, n, .0155, .98, tri=950, thick=.0005), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .50, .86, .038, .004, .003, 4, 14), cuir if n == 'r' else plaque, 'forearm_' + n)
    M = S.b['weapon_l'].M
    for i, y in enumerate(body.FY):
        p = [(.020, y, -.030), (.046, y, -.026), (.080, y * 1.15, -.030), (.115, y * 1.3, -.052), (.132, y * 1.35, -.078)]
        k.add(geo.xf(geo.sweep('griffe', geo.smooth_path(p, 9), np.linspace(.0062, .0008, 9), 6, (1, .7)), M), plaque, 'hand_l')
    k.add(geo.xf(geo.box('barre', (.024, 0, -.030), (.007, .046, .006), .002, 1), M), plaque, 'hand_l')
    # ceinture de corde, pans déchirés
    zb = J['hips'][2] + .03 * S.H
    k.add(body.skirt(S, zb + .03, .62, .140, .185, (0, 1), 54, 8, .005, .014, 9, .26, 4, sq=(1, .86), freq=12), noir, body.skirt_bind(S, zb, 1.0), it=3)
    k.add(gear.rope_coil(sh, (0, J['hips'][1], zb + .03), (0, .04, 1), 2, .0085, off=.013, n=30), corde, 'hips')
    k.add(geo.sweep('bout', geo.smooth_path([(.05, -.155, zb + .02), (.06, -.18, zb - .08), (.055, -.175, zb - .20)], 9), .008, 6), corde, body.skirt_bind(S, zb, .9), it=0)
    # croix de sangles et couteau dans le dos
    st = body.wrap_strap(sh, J['chest'] + A([0, .0, .03]), (.70, 0, .70), 0, 1, .032, .005, (0, 0, 0), 34, .004)
    k.add(st, cuir, ['spine', 'chest', 'clavicle_l'], it=3)
    # capuchon pointu et cape
    hd = gear.hood(S, True, .012, .075, tri=1700, amp=.009, point=.11, seed=8, open_=1.02)
    k.add(hd, noir, gear.HOOD_BIND(S), it=5)
    for z1, ar, seed, tr, r1 in ((.80, (.21, .79), 3, .42, .235), (1.12, (.14, .86), 7, .20, .245)):
        k.add(gear.cape(S, z1, ar, .070, r1, 44 if tr > .3 else 40, 10, tr, seed, waves=8, wave=.012, freq=15), noir if tr > .3 else toile, gear.cape_bind(S), it=4)
    # masque
    m = gear.head_piece(S, mask())
    k.add(m, fonte, 'head', den=1.5, keep=True)
    ry = gear.head_rays(S, [(sx * x, None, z) for sx in (-1, 1) for x, z in ((.058, .058), (.030, .098), (.056, -.05), (.036, -.105))])
    k.add(body.studs(m, ry, .0068, 6), plaque, 'head')
    k.add(body.wrap_strap(hd, gear.hc(S)[0] + A([0, 0, .035]), (0, 0, 1), .17, .83, .020, .004, (0, .0, 0), 20, .003, closed=False), cuir, 'head')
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
    W = (A([-.33, -.22, c[2] - .20]), (.10, -.80, .58), (.0, -.58, -.80))
    L = (A([.30, -.30, c[2] - .10]), (-.45, -.30, .84), (-.1, -.93, -.35))
    m = Moves(P, W, L, H, feet=((.03, -.13, 0), (-.03, .12, 0)), crouch=.05, lean=16)
    out = {'Idle': m.idle(2.4, 1.3, 16)}
    out['Walk'] = m.gait(1.5, .92, .61, .085, bob=.011, sway=.012, twist=9, lean=14, arm=.034, drop=.042, width=.65, roll=2.2, nod=1.4)
    m.around(out, (1.3, .86), (1.2, .62), lift=.07, lean=13, arm=.016, drop=.045)
    Wr = (A([-.38, -.04, c[2] - .16]), (-.25, .62, .55), (-.2, -.7, .7))
    Lr = (A([.34, -.22, c[2] - .12]), (-.2, -.2, .9), (.2, -.9, -.2))
    out['Run'] = m.gait(4.2, .58, .36, .16, True, bob=.018, sway=.006, twist=12, lean=21, arm=.050, W=Wr, Sl=Lr, pitch=(-8, 50), drop=.055, width=.55, roll=2.2, nod=1.5)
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
    out['Entrance'] = m.rally(4.2, .58, 3, (A([-.50, -.10, c[2] + .30]), (-.35, -.10, .92), (-.1, -.98, -.1)), (A([.50, -.16, c[2] + .22]), (.20, -.30, .92), (.35, -.90, -.2)), 22, duty=.36, lift=.16, run=True, bob=.018, sway=.006, twist=12, lean=21, arm=.050, W=Wr, Sl=Lr, pitch=(-8, 50), drop=.055, width=.55, roll=2.2, nod=1.5)
    return out
