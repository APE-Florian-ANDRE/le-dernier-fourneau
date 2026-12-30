"""Vorgar, le Sonneur : colosse coiffé d'une cloche fêlée, cotte de mailles, étole de grelots, battant de cloche pour masse."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Human
from lib.rig import basis
from lib.solve import m2q
from lib.bake import Kit, finish
from lib.clips import Moves, sm, tau, write_all
from lib.sdf import Solid, decimate, push, coords
from lib.rig import unit

A = np.array


def bell():
    """Grande cloche (bord en bas à z=0) : fêlure béante en éclair, bord ébréché, ouïes percées à gauche de la fêlure."""
    out = [(.326, .004), (.330, .018), (.318, .042), (.288, .085), (.256, .140), (.234, .205), (.220, .275), (.210, .345), (.198, .400), (.174, .436), (.135, .458), (.080, .468), (.0, .472)]
    pr = geo.smooth_path([(a, b, 0) for a, b in out], 30)[:, :2]
    so = Solid((-.37, -.37, -.03), (.37, .37, .50), .0085)
    so.revolve(pr, .0115)
    zz = [(.165, -.04), (.112, .045), (.158, .100), (.092, .175), (.126, .225), (.076, .300), (.092, .345)]
    w = [.036, .028, .025, .019, .015, .010, .005]
    for (p0, w0), (p1, w1) in zip(zip(zz[:-1], w[:-1]), zip(zz[1:], w[1:])):
        d = A([p1[0] - p0[0], 0, p1[1] - p0[1]])
        L = np.linalg.norm(d)
        u = d / L
        Rm = np.stack([np.cross((0, 1, 0), u), (0, 1, 0), u], 1)
        so.box((A([p0[0], 0, p0[1]]) + A([p1[0], 0, p1[1]])) / 2 + A([0, -.28, 0]), ((w0 + w1) / 2, .16, L / 2 + .008), .002, .003, rot=Rm, op='sub')
    for i in range(4):
        so.box((-.062, -.26, .275 - i * .036), (.038, .14, .0085), .003, .003, rot=geo.R('Y', 6), op='sub')
    for an, r in ((2.4, .035), (4.1, .050), (5.3, .028)):
        so.ell((math.sin(an) * .33, -math.cos(an) * .33, -.004), (r * 1.4, r * 1.4, r), .004, op='sub')
    ob = so.mesh('cloche')
    push(ob, lambda P, N: .0022 * body.NZ(P, 9, 2))
    decimate(ob, 5200)
    geo.axisuv(ob, (0, 0, 0), (0, 0, .5), .25)
    return ob


def small_bell(s=1.0):
    return geo.lathe('grelot', [(.034 * s, 0), (.036 * s, .003 * s), (.028 * s, .018 * s), (.022 * s, .040 * s), (.017 * s, .050 * s), (.004 * s, .054 * s), (.004 * s, .062 * s)], 12, thick=.003 * s)


def clapper():
    """Battant : tige forgée, boule facettée et bouton de frappe. Tête vers +Z."""
    z = np.linspace(-.50, .86, 26)
    st = geo.sweep('tige', [(0, 0, v) for v in z], [.026 + .004 * math.sin(v * 11) + .010 * max(0, (v - .55) / .31) for v in z], 9)
    so = Solid((-.24, -.24, .78), (.24, .24, 1.36), .010)
    so.ell((0, 0, 1.02), (.150, .150, .165), 0)
    so.cone((0, 0, .84), (0, 0, .94), .050, .085, .05)
    so.cone((0, 0, 1.12), (0, 0, 1.28), .080, .052, .03)
    so.box((0, 0, 1.02), (.165, .165, .030), .012, .02)
    ob = so.mesh('boule')
    push(ob, lambda P, N: .004 * body.NZ(P, 12, 3) - .012 * np.maximum(body.NZ(P + 5, 13, 2) - .45, 0) * 2)
    decimate(ob, 1900)
    ey = geo.sweep('oeil', [(math.cos(a) * .058, 0, math.sin(a) * .058 - .555) for a in np.linspace(0, 6.283, 16, endpoint=False)], .019, 7, up=(0, 1, 0), closed=True)
    fr = [geo.lathe('frette', [(.028, v - .020), (.042, v - .014), (.042, v + .014), (.028, v + .020)], 14) for v in (-.48, .30, .80)]
    gr = geo.sweep('gaine', [(0, 0, v) for v in np.linspace(-.18, .16, 22)], [.0315 + .0022 * (i % 2) for i in range(22)], 10)
    return st, ob, [ey, *fr], gr


def skel():
    return rig.human(H=2.86, shoulder=1.34, hunch=.36, girth=1.26, stance=1.15, arm=1.06, neck=.45)


def build():
    S = skel()
    J, H = S.j, S.H
    k = Kit('f_sonneur', 2048, S, 32000)
    br = mats.bronze('cloche', (.30, .175, .085), patina=.62, wear=1.2, soot=.55, edge=.006)
    lai = mats.bronze('grelots', (.42, .25, .11), patina=.35, soot=.45, edge=.003)
    fer = mats.iron('battant', (.125, .118, .112), rust=.50, wear=1.6, soot=.35, edge=.010, blood=.35)
    plaque = mats.iron('plaque', (.12, .112, .106), rust=.55, wear=1.2, soot=.45, edge=.006)
    maille = mats.mail('mailles', ring=.017, rust=.45, mud=.0)
    drap = mats.cloth('robe', (.130, .026, .019), weave=300, soot=.5, mud=.9, var=.6)
    drap2 = mats.cloth('etole', (.260, .215, .145), weave=320, soot=.5, mud=.3, blood=.3)
    cuir = mats.leather('cuir', (.052, .029, .018), wear=.9, soot=.45, mud=.5, edge=.007, burn=.5)
    bande = mats2.linen('bandes', (.24, .195, .135), soot=.7, blood=.5, band=.045)
    corde = mats2.rope('corde', (.23, .17, .10), turns=22)
    peau = mats2.skin('cou', (.30, .20, .155), age=.8, dirt=.9, pallor=.5, scars=1)
    feu = sourd.lueur(scale=.45)

    sh = body.shirt(S, 1.12, .030, belly=.05, chest=1.08, to=.45, tri=4200, amp=.011, seed=31, vox=.013)
    k.add(sh, maille, rig.UPPER, soft=.22, it=5)
    k.add(body.trousers(S, 1.05, .020, tri=1700, amp=.012, seed=32, vox=.014), drap, rig.LOWER)
    bt, so = body.boots(S, 1.15, top=.24, tri=1100, vox=.010)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
        an, kn = J['an_' + n], J['kn_' + n]
        rows = [[an + (kn - an) * t + A([math.sin(a) * r, -math.cos(a) * r * 1.05, 0]) for a in np.linspace(-1.45, 1.45, 15)] for t, r in ((.14, .104), (.17, .098), (.55, .120), (.80, .126), (.86, .134))]
        g = geo.outward(geo.grid('jambiere', A(rows), thick=.009))
        k.add(g, plaque, 'shin_' + n)
        k.add(body.studs(g, [(an + (kn - an) * t + A([math.sin(a), -math.cos(a), 0]), A([-math.sin(a), math.cos(a), 0])) for t in (.22, .78) for a in (-1.1, 0, 1.1)], .013, 7), lai, 'shin_' + n)
    zb = J['hips'][2] + .03 * H
    # jupes : mailles, puis robe longue fendue sur les côtés
    k.add(body.skirt(S, zb + .04, 1.02, .275, .345, (0, 1), 60, 8, .010, .012, 9, .05, 2, sq=(1, .88), freq=22), maille, body.skirt_bind(S, zb, 1.0), it=4)
    for a0, a1, sd in ((-.215, .215, 3), (.285, .715, 9)):
        k.add(body.skirt(S, zb + .03, .40, .262, .395, (a0, a1), 40, 14, .010, .026, 8, .20, sd, sq=(1, .90), freq=13), drap, body.skirt_bind(S, zb, 1.0), it=5)
    # étole : bande de drap clouée de grelots
    pan = body.skirt(S, zb + .10, .62, .292, .390, (-.055, .055), 11, 14, .008, .006, 2, .08, 5, sq=(1, .95), freq=20)
    k.add(pan, drap2, body.skirt_bind(S, zb, 1.0), it=4)
    b = gear.belt(S, sh, zb + .06, .095, .013, (0, .03, 0), off=.028)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], lai, 'hips')
    # ceinture de cordes de cloche nouées, brins pendants
    k.add(gear.rope_coil(sh, (0, J['hips'][1], zb + .02), (0, .03, 1), 2, .019, off=.052, n=38, gap=.036), corde, 'hips')
    for x, z1, ln in ((.12, .0, .55), (.165, -.01, .40), (-.20, 0, .48)):
        y = -.29 if x > 0 else -.25
        P = geo.smooth_path([(x, y, zb + z1), (x * 1.12, y - .05, zb - ln * .4), (x * 1.18, y - .06, zb - ln)], 12)
        k.add(geo.sweep('brin', P, [.018] * 10 + [.026, .020], 7), corde, body.skirt_bind(S, zb, 1.0), it=0)
        k.add(geo.xf(small_bell(1.5), geo.M4(p=P[-1] + A([0, 0, -.095]))), lai, lambda P_, x=x: {'thigh_l' if x > 0 else 'thigh_r': .8, 'hips': .2}, it=0)
    # baudriers en X portant des grelots
    for tl, z0 in (((.74, 0, .67), .08), ((-.74, 0, .67), .05)):
        st = body.wrap_strap(sh, J['chest'] + A([0, .02, z0]), tl, 0, 1, .070, .010, (0, 0, 0), 44, .012)
        P = coords(st).reshape(-1, 6, 3)
        k.add(st, cuir, ['spine', 'chest'], it=3)
        for i in range(3, 13, 2):
            c = P[i, 1:3].mean(0)
            nr = unit(c - (J['chest'] + A([0, .02, z0])))
            gb = small_bell(1.15)
            k.add(geo.xf(gb, geo.look(c + nr * .012 + A([0, 0, -.045]), unit(nr * .25 + A([0, 0, 1.0])))), lai, ['spine', 'chest'], it=0)
    # bras
    for n in 'lr':
        so = Solid(np.minimum(J['el_' + n], J['wr_' + n]) - .15, np.maximum(J['el_' + n], J['wr_' + n]) + .15, .010)
        e, w = J['el_' + n], J['wr_' + n]
        so.chain([(e - unit(w - e) * .06, .088), (e * .6 + w * .4, .094), (w + unit(w - e) * .04, .062)], .02)
        fo = so.mesh('avantbras'); body.folds(fo, .006, 9); decimate(fo, 900)
        geo.axisuv(fo, e, w, .085)
        k.add(fo, bande, ['upperarm_' + n, 'forearm_' + n, 'hand_' + n], it=4)
        k.add(body.fist(S, n, .033, 1.16, tri=1700, thick=.003), bande, 'hand_' + n)
        br_ = gear.bracer(S, n, .36, .94, .108, .010, .014, 7, 20)
        k.add(br_, plaque, 'forearm_' + n)
        a, d = e, unit(w - e)
        x0 = unit(np.cross(d, (0, 1, 0)))
        for q in (.40, .90):
            pts = [(a + (w - a) * q + (x0 * math.cos(t) + np.cross(d, x0) * math.sin(t)) * .4, -(x0 * math.cos(t) + np.cross(d, x0) * math.sin(t))) for t in np.linspace(0, 6.28, 8, endpoint=False)]
            k.add(body.studs(br_, pts, .012, 7), lai, 'forearm_' + n)
        # épaulières en demi-cloches
        sx = 1 if n == 'l' else -1
        # demi-cloche pleine : lèvre épaisse, creux fermé par un cuir, plus aucun jour sous l'épaule
        so = Solid((-.29, -.29, -.12), (.29, .29, .18), .010)
        so.revolve(geo.smooth_path([(.250, -.080, 0), (.256, -.066, 0), (.238, -.040, 0), (.212, .010, 0), (.190, .055, 0), (.152, .098, 0), (.096, .128, 0), (.040, .138, 0), (.0, .139, 0)], 24)[:, :2], .016)
        for an_, r_ in ((1.1 + (n == 'l'), .020), (3.6, .015), (5.0, .012)):
            so.ell((math.sin(an_) * .268, -math.cos(an_) * .268, -.086), (r_ * 1.4, r_ * 1.4, r_), .004, op='sub')
        pb = so.mesh('demicloche')
        push(pb, lambda P, N: .003 * body.NZ(P, 9, 2) - .006 * np.maximum(body.NZ(P + 3, 12, 2) - .45, 0) * 2)
        decimate(pb, 1500)
        geo.axisuv(pb, (0, 0, -.1), (0, 0, .2), .2)
        fond = geo.lathe('fond', [(.0008, -.020), (.120, -.024), (.205, -.038), (.232, -.052)], 24, thick=.008)
        Mp = geo.M4(geo.R('Y', sx * 34), J['sh_' + n] + A([sx * .055, .005, .035]))
        geo.xf(pb, Mp)
        k.add(geo.xf(fond, Mp), cuir, lambda P, n=n: {'clavicle_' + n: .45, 'upperarm_' + n: .55}, it=0)
        k.add(pb, br, lambda P, n=n: {'clavicle_' + n: .45, 'upperarm_' + n: .55}, it=0)
        k.add(geo.xf(geo.sweep('couronne', [(math.cos(t) * .045, 0, math.sin(t) * .045 + .16) for t in np.linspace(0, 6.283, 14, endpoint=False)], .013, 7, up=(0, 1, 0), closed=True), Mp), br, lambda P, n=n: {'clavicle_' + n: .45, 'upperarm_' + n: .55}, it=0)
        ln = gear.pauldron(S, n, 4, .165, 1.30, thick=.010, spread=100, tilt=20)[2:]
        for ob, rv in ln:
            for o in (ob, rv):
                k.add(o, plaque, 'upperarm_' + n)
    # cou, camail, cloche
    c, r = gear.hc(S)
    so = Solid(c - .40, c + .32, .012)
    so.ell(c, r * .95, 0); so.cone(c, J['neck'] + A([0, 0, -.05]), .115, .150, .05)
    nk = so.mesh('cou'); decimate(nk, 600)
    k.add(nk, peau, gear.HOOD_BIND(S), it=3, den=.5)
    u = np.linspace(0, 1, 40, endpoint=False) * 2 * math.pi
    rows = [np.stack([J['neck'][0] + np.sin(u) * rr, J['neck'][1] + .03 - np.cos(u) * rr * .92, J['neck'][2] + z + 0 * u + .012 * np.sin(u * 9) - .05 * np.cos(u)], 1) for rr, z in ((.345, -.155), (.325, -.10), (.275, -.03), (.215, .03), (.165, .08))]
    k.add(geo.outward(geo.grid('camail', A(rows), True, thick=.010)), maille, ['chest', 'clavicle_l', 'clavicle_r', 'neck'], it=4)
    Mb = geo.M4(geo.R('X', 5) @ geo.R('Y', -4), c + A([0, .012, -.215]))
    be = geo.xf(bell(), Mb)
    k.add(be, br, 'head', den=1.35, keep=True, sharp=34)
    # le feu qui le tient debout : on ne le voit que par la fêlure et les ouïes
    k.add(geo.xf(geo.lathe('coeur', [(.0008, .040), (.120, .050), (.205, .085), (.212, .160), (.192, .250), (.176, .340), (.140, .410), (.0008, .425)], 24), Mb), feu, 'head', keep=True)
    for z, rr, th in ((.052, .324, .008), (.112, .281, .007), (.128, .272, .005), (.352, .217, .007), (.372, .213, .005)):
        a = np.linspace(.62, 2 * math.pi - .02, 46) if z < .30 else np.linspace(.50, 2 * math.pi + .20, 46)
        k.add(geo.xf(geo.sweep('filet', np.stack([np.sin(a) * rr, -np.cos(a) * rr, 0 * a + z], 1), th, 6, (1, .8)), Mb), br, 'head', keep=True)
    # anses de suspension, chaîne brisée
    for a in (0, 60, 120):
        p = geo.smooth_path([(-.075, 0, .465), (-.082, 0, .525), (-.045, 0, .568), (0, 0, .578), (.045, 0, .568), (.082, 0, .525), (.075, 0, .465)], 15)
        k.add(geo.xf(geo.sweep('anse', p, .0165, 8), Mb @ geo.M4(geo.R('Z', a))), br, 'head')
    ch, _ = geo.chain([(Mb @ A(q + (1,)))[:3] for q in ((0, .05, .60), (.03, .16, .57), (.05, .26, .46), (.05, .325, .30), (.06, .36, .12))], .086, .056, .0095, 8, 5)
    k.add(ch, plaque, 'head')
    # crochets de fer rivés dans la chair, corde de sonneur dans le dos
    tb = body.bvh(sh)
    for sx in (-1, 1):
        P = geo.smooth_path([(sx * .06, 0, J['neck'][2] - .02), (sx * .11, 0, J['chest'][2] + .10), (sx * .14, 0, J['hips'][2] + .1), (sx * .15, 0, J['hips'][2] - .30)], 22)
        y = [(body.onto(tb, (q[0], 2, max(q[2], zb)), (0, -1, 0)) or (A([0, .25, 0]),))[0][1] for q in P]
        P[:, 1] = np.maximum(np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid'), y) + .034 + np.clip(zb + .1 - P[:, 2], 0, .1) * .5
        k.add(geo.sweep('corde_dos', P, .021, 7), corde, gear.cape_bind(S), it=3)
        k.add(geo.sweep('noeud', P[-2:] + A([[0, 0, .03], [0, 0, -.05]]), [.040, .034], 8), corde, gear.cape_bind(S), it=0)
    # battant
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    st, ba, fe, ga = clapper()
    k.add(geo.xf(st, M), fer, 'weapon_r')
    k.add(geo.xf(ba, M), fer, 'weapon_r', den=1.1, keep=True)
    for o in fe:
        k.add(geo.xf(o, M), plaque, 'weapon_r')
    k.add(geo.xf(ga, M), cuir, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S)), quality=84)


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(-.34, geo.R('Y', -25)))
    P.tips = ((0, 1.02, 0, .17), (0, 1.26, 0, .04), (0, -.6, 0, .03))
    c = J['chest']
    # Repos : battant posé sur l'épaule droite, une main libre.
    W = (A([-.52, -.42, c[2] - .10]), (-.05, .50, .86), (-.15, -.85, .50))
    L = (A([.60, -.34, c[2] - .52]), (-.30, -.80, .50), (.2, -.70, -.68))
    m = Moves(P, W, L, H, feet=((.02, -.08, 0), (-.03, .09, 0)), crouch=.022, lean=7, rest={'lh': (0,)})
    out = {'Idle': m.idle(4.2, 1.5, 8)}
    out['Walk'] = m.gait(1.4, 1.42, .63, .075, bob=.012, sway=.024, twist=8, lean=9, arm=.030, width=1.0, roll=4, pitch=(-13, 32))
    m.around(out, (1.2, 1.34), (1.05, .98), lean=9, arm=.015)
    out['Run'] = m.gait(2.8, .96, .46, .12, True, bob=.014, sway=.016, twist=12, lean=20, arm=.045, width=.9, roll=4, pitch=(-10, 46), drop=.04)
    step = lambda y, a=.36, b=.50, c_=.76: {
        'foot_l': [(0, (0, 0, 0)), (a, (0, 0, 0), True), ((a + b) / 2, (0, y * .5, .05)), (b, (.01, y, 0), True), (c_, (.01, y, 0), True), ((c_ + .97) / 2, (0, y * .4, .035)), (.97, (0, 0, 0), True)],
        'fr_l': [(0, (0, 0, 0)), (a, (0, 0, 0)), ((a + b) / 2, (-12, 0, 0)), (b + .01, (0, 0, 0)), (c_, (0, 0, 0)), ((c_ + .97) / 2, (12, 0, 0)), (.97, (0, 0, 0))],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.53, (24, 0, 0)), (.70, (26, 0, 0)), (.9, (0, 0, 0))]}
    # Battant à deux mains, oblique, de l'épaule droite vers le sol à gauche.
    up = (A([-.34, .10, c[2] + .74]), (-.10, .80, .58), (.08, -.58, .80))
    mid = (A([-.16, -.42, c[2] + .66]), (-.05, -.42, .90), (.15, -.90, -.40))
    hit = (A([-.02, -.74, c[2] + .10]), (.14, -.93, .32), (-.15, -.34, -.93))
    low = (A([.10, -.70, c[2] - .16]), (.34, -.93, .10), (-.30, -.20, -.93))
    out['Attack_A'] = m.keyed(1.8, {
        'w': [(0, W), (.14, m.dw(W, (0, -.02, .03), (6, 0, 0))), (.32, up), (.42, m.dw(up, (-.01, .02, .01), (-9, 0, -4)), True), (.465, mid), (.50, hit), (.56, low), (.70, m.dw(low, (0, .015, -.01))), (.86, m.dw(W, (.03, -.05, -.10), (24, 0, 0))), (1, W, True)],
        'lh': [(0, (0,)), (.10, (0,)), (.26, (1,)), (.72, (1,)), (.86, (0,)), (1, (0,))],
        'hip': [(0, (0, 0, 0)), (.16, (0, .015, -.02)), (.40, (-.01, .045, .008)), (.50, (.012, -.08, -.04)), (.58, (.014, -.095, -.07)), (.74, (.01, -.08, -.05)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (-4, 0, -16)), (.51, (5, 0, 14)), (.60, (8, 0, 18)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (-9, 0, -10)), (.51, (8, 0, 8)), (.60, (13, 0, 12)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (-14, 0, -16)), (.51, (10, 0, 12)), (.60, (17, 0, 18)), (.80, (5, 0, 4)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (12, 0, 24)), (.51, (-14, 0, -16)), (.62, (-22, 0, -22)), (.70, (-20, 5, -22)), (.78, (-14, -5, -10)), (1, (0, 0, 0), True)], **step(-.13)})
    # Circulaire : il s'enroule, puis un tour complet qui s'achève à l'impact (mi-clip).
    wd = (A([-.62, .02, c[2] - .04]), (-.72, .68, -.05), (-.55, -.60, .55))
    sw = (A([-.40, -.62, c[2] + .02]), (-.55, -.80, .20), (.80, -.55, .10))
    en = (A([.10, -.72, c[2] - .02]), (.70, -.68, .22), (.68, .70, .10))
    out['Attack_B'] = m.keyed(2.2, {
        'w': [(0, W), (.16, wd), (.30, m.dw(wd, (-.01, .03, -.02), (0, 0, -8)), True), (.37, sw), (.44, m.dw(sw, (0, 0, .01), (0, 0, 6))), (.50, en), (.58, m.dw(en, (.03, .05, -.01), (0, 0, 22))), (.70, m.dw(en, (.02, .05, -.05), (6, 0, 16))), (.86, m.dw(W, (.02, -.04, -.08), (20, 0, 0))), (1, W, True)],
        'lh': [(0, (0,)), (.08, (0,)), (.20, (1,)), (.70, (1,)), (.84, (0,)), (1, (0,))],
        'spin': [(0, (0,)), (.30, (-28,), True), (.36, (30,)), (.50, (332,)), (.56, (360,), True), (1, (360,), True)],
        'hip': [(0, (0, 0, 0)), (.28, (-.01, .02, -.055)), (.40, (0, 0, -.02)), (.50, (0, -.02, -.045)), (.60, (0, -.02, -.06)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.28, (4, 0, -18)), (.38, (2, 0, -4)), (.50, (4, 0, 12)), (.60, (6, 0, 16)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.28, (6, 0, -26)), (.38, (0, 0, -8)), (.50, (2, 0, 16)), (.60, (6, 0, 24)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.28, (0, 0, 34)), (.38, (-4, 0, 16)), (.50, (-4, 0, -18)), (.62, (-8, 0, -30)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.30, (0, 0, 0), True), (.36, (-.02, .06, .012), True), (.50, (-.02, .06, .012), True), (.56, (0, 0, 0), True), (1, (0, 0, 0))],
        'foot_r': [(0, (0, 0, 0)), (.30, (0, 0, 0), True), (.38, (-.04, .04, .09)), (.48, (-.04, .0, .09)), (.55, (0, 0, 0), True), (1, (0, 0, 0))],
        'fr_l': [(0, (0, 0, 0)), (.30, (0, 0, 0)), (.36, (22, 0, 0)), (.50, (22, 0, 0)), (.56, (0, 0, 0)), (1, (0, 0, 0))]})
    out['Hit'] = m.hit(.5)
    # Sonnerie et étourdissement : la cloche ballotte, un dernier coup de tête à 90 % du clip.
    hk = [(0, (0, 0, 0))]
    ck = [(0, (0, 0, 0))]
    hp = [(0, (0, 0, 0))]
    for i in range(1, 8):
        s = 1 if i % 2 else -1
        g = .55 + .45 * i / 7
        hk.append((.04 + .108 * i, (4, s * 26 * g, s * 10 * g)))
        ck.append((.015 + .108 * i, (6, s * 13 * g, s * 8 * g)))
        hp.append((.108 * i, (s * .022 * g, 0, -.022 - .006 * (i % 2))))
    hk += [(.86, (-24, 0, 0)), (.90, (30, 0, 0)), (.94, (20, 4, 0)), (1, (0, 0, 0), True)]
    ck += [(.85, (-14, 0, 0)), (.90, (18, 0, 0)), (.95, (12, 0, 0)), (1, (0, 0, 0), True)]
    hp += [(.85, (0, .03, .0)), (.90, (0, -.02, -.05)), (1, (0, 0, 0), True)]
    pl = (A([-.42, -.60, c[2] - .20]), (.05, -.30, -.95), (-.05, -.95, .30))
    lh = (A([.44, -.20, c[2] + .30]), (-.50, .10, .85), (-.30, -.85, -.30))
    out['Stagger'] = m.keyed(2.6, {
        'w': [(0, W), (.14, pl), (.80, pl), (.90, m.dw(pl, (0, -.01, -.03))), (1, W, True)],
        's': [(0, L), (.12, lh), (.80, lh), (.87, m.dw(lh, (.10, .06, .06), (-20, 0, -20))), (1, L, True)],
        'head': hk, 'chest': ck, 'spine': [(k[0], tuple(v * .5 for v in k[1])) for k in ck[:-1]] + [(1, (0, 0, 0), True)], 'hip': hp})
    out['Death'] = m.death_front(3.0, .038)
    # À genoux : le battant planté debout devant lui, les deux mains dessus, la cloche basse.
    end = {ch: ks[-1][1] for ch, ks in m.knees(.06).items()}
    hx, hy, hz = end['hip']
    qt = lambda dz=0: (A([-.04, -.66, .64 + dz]), (.02, .04, 1), (.1, -1, .1))
    out['Yield'] = m.planted(4.6, {
        **{ch: [(0, v), (1, v)] for ch, v in end.items() if ch != 'hip'},
        'el_r': [(0, (-.9, .2, -.4)), (1, (-.9, .2, -.4))], 'el_l': [(0, (.9, .2, -.4)), (1, (.9, .2, -.4))],
        'w': [(0, qt()), (.5, qt(.004)), (1, qt())], 'lh': [(0, (1,)), (1, (1,))],
        'hip': [(0, (hx, hy, hz)), (.5, (hx, hy, hz - .006)), (1, (hx, hy, hz))],
        'spine': [(0, (6, 0, 0)), (.5, (8, 0, 0)), (1, (6, 0, 0))], 'chest': [(0, (8, 0, 0)), (.45, (11, 0, 0)), (1, (8, 0, 0))],
        'head': [(0, (18, 0, 4)), (.4, (22, 0, 0)), (.7, (19, 0, -4)), (1, (18, 0, 4))]}, loop=True)
    # Arrivée : il court en sonnant de la tête, le battant haut ; quatre volées, puis l'arme retombe.
    hi = (A([-.62, -.30, c[2] + .30]), (-.12, .22, .97), (-.15, -.95, .20))
    lo = (A([.66, -.30, c[2] - .10]), (.10, -.55, .80), (.35, -.80, -.45))

    def volley(c_, k):
        e = sm(k / .16) * (1 - sm((k - .82) / .18))
        b = math.sin(k * 4 * tau) * e
        c_['head'] = c_['head'] + A([6 * abs(b), 24 * b, 12 * b])
        c_['chest'] = c_['chest'] + A([-9 * e, -8 * b, 0])
        c_['spine'] = c_['spine'] + A([-7 * e, -3 * b, 0])
        for ch, w in (('w', hi), ('s', lo)):
            q = m2q(basis(w[1], w[2]))
            q = q if q @ c_[ch + 'q'] > 0 else -q
            c_[ch + 'p'], c_[ch + 'q'] = c_[ch + 'p'] * (1 - e) + w[0] * e, c_[ch + 'q'] * (1 - e) + q * e
    out['Entrance'] = m.gait(2.8, .96, .46, .12, True, bob=.014, sway=.016, twist=12, lean=20, arm=.045, width=.9, roll=4, pitch=(-10, 46), drop=.04, laps=4, over=volley)
    return out
