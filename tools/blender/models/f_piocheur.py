"""Le Piocheur : mineur trapu dont la tête est prise dans une cage de lampe de mine, bras nus, tablier de cuir roux, corde en bandoulière, pic de guerre."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push
from lib.rig import unit, ARM

A = np.array


def lampe():
    """Lampe de mine enfilée sur la tête : embase vissée, barreaux, coiffe à ouïes, anse. Repère de tête, 1,80 m."""
    base = geo.lathe('embase', [(.098, -.158), (.122, -.154), (.126, -.142), (.118, -.134), (.118, -.108), (.125, -.100), (.123, -.088), (.108, -.084)], 26, thick=.010)
    dome = geo.lathe('coiffe', [(.108, .080), (.126, .084), (.130, .094), (.116, .102), (.110, .128), (.094, .152), (.080, .158), (.080, .178), (.090, .182), (.086, .194), (.050, .212), (.0008, .216)], 26, thick=.008, wob=lambda P: P + .0035 * body.NZ(P.astype(np.float32), 16, 2)[..., None] * A([1, 1, .4]))
    bars = []
    for i in range(8):
        a = (i + .5) / 8 * 2 * math.pi
        bow = .003 * math.sin(i * 2.7)
        if i == 2:   # un barreau arraché, tordu vers l'extérieur
            bars.append(geo.sweep('barreau', geo.smooth_path([(math.sin(a) * .117, -math.cos(a) * .117, .086), (math.sin(a) * .122, -math.cos(a) * .122, .045), (math.sin(a) * .150, -math.cos(a) * .150, .012)], 8), .0062, 6))
            continue
        bars.append(geo.sweep('barreau', [(math.sin(a) * (.117 + bow * math.sin(t * 3.14)), -math.cos(a) * (.117 + bow * math.sin(t * 3.14)), -.090 + .178 * t) for t in np.linspace(0, 1, 6)], .0062, 6))
    mid = geo.lathe('cercle', [(.116, -.010), (.124, -.008), (.124, .002), (.116, .004)], 26, thick=.004)
    h = geo.sweep('anse', geo.smooth_path([(-.030, 0, .205), (-.036, 0, .245), (0, .006, .272), (.036, 0, .245), (.030, 0, .205)], 14), .0068, 7)
    vis = [geo.rivet((math.sin(a) * .124, -math.cos(a) * .124, -.121), (math.sin(a), -math.cos(a), 0), .0085) for a in np.linspace(0, 6.283, 10, endpoint=False)]
    n = 12
    f = geo.lathe('lueur', [(.028, -.100), (.070, -.086), (.090, -.050), (.094, .0), (.086, .050), (.060, .088), (.020, .100)], 22)
    return base, dome, bars, [mid, h, *vis], f


def pick():
    """Pic de guerre, repère d'arme : manche +Z, pointe +X."""
    h = geo.sweep('manche', [(.004 * math.sin(z * 9), .003 * math.sin(z * 7 + 1), z) for z in np.linspace(-.30, .74, 14)], [.0165 + .0025 * math.cos(z * 14) for z in np.linspace(-.30, .74, 14)], 9, (1.12, .9))
    P, w = geo.smooth_path([(-.17, 0, .665), (-.08, 0, .705), (0, 0, .715), (.10, 0, .708), (.20, 0, .675), (.31, 0, .600)], 22), np.linspace(0, 1, 22)
    rr = np.interp(w, [0, .05, .2, .36, .5, .75, .97, 1], [.017, .020, .021, .030, .026, .019, .005, .001])
    head = geo.sweep('fer', P, rr, 10, (1, .78), up=(0, 0, 1), power=3.0)
    sock = geo.box('douille', (0, 0, .705), (.034, .030, .052), .008, 2)
    ring = [geo.lathe('frette', [(.021, z - .012), (.025, z - .008), (.025, z + .008), (.021, z + .012)], 12) for z in (.60, -.29)]
    wrap = geo.sweep('gaine', [(0, 0, z) for z in np.linspace(-.10, .10, 14)], [.0195 + .0012 * (i % 2) for i in range(14)], 10, (1.1, .92))
    rv = [geo.rivet((x, sy * .029, z), (0, sy, 0), .008) for x, z in ((0, .73), (0, .68)) for sy in (-1, 1)]
    return h, [head], [sock, *ring, *rv], wrap


def skel():
    return rig.human(H=1.88, shoulder=1.20, hunch=.42, girth=1.16, stance=1.15, neck=.70)


def build():
    S = skel()
    J = S.j
    k = Kit('f_piocheur', 1024, S, 18000)
    fonte = mats.iron('fonte', (.12, .113, .108), rust=.52, wear=1.1, soot=.45, edge=.004)
    plaque = mats.iron('plaque', (.15, .14, .13), rust=.62, wear=1.2, soot=.4, edge=.004, blood=.15)
    acier = mats3.blade('pointe', (.33, .33, .33), rough=.3, stain=.7, rust=.55, blood=.45, axis='x')
    cuir = mats.leather('tablier', (.105, .050, .027), wear=.6, soot=.30, mud=.6, edge=.006, burn=.8, blood=.25)
    cuir2 = mats.leather('bottes', (.050, .032, .022), wear=.8, soot=.4, mud=1.0, edge=.006)
    laine = mats.cloth('laine', (.200, .165, .115), weave=120, soot=.38, mud=.3)
    toile = mats.cloth('chausses', (.062, .054, .046), weave=130, twill=True, soot=.4, mud=1.0)
    coiffe = mats.leather('col', (.075, .045, .030), wear=.9, soot=.4, mud=.1, edge=.006)
    peau = mats2.skin('peau', (.270, .175, .135), age=.7, dirt=.9, red=.7, pallor=.22, scars=1.0)
    feu = sourd.lueur()
    bande = mats2.linen('bandes', (.27, .22, .155), soot=.6, blood=.4, band=.028)
    corde = mats2.rope('corde', turns=26)
    bois = mats.wood('manche', (.15, .085, .042), soot=.5, wear=.8)

    sh = body.shirt(S, 1.08, .020, belly=.030, to=.02, tri=3000, amp=.010)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, 1.02, .016, tri=2100, baggy=.004), toile, ['hips', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r'])
    bt, so = body.boots(S, 1.12, top=.215, tri=950)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
    for n in 'lr':   # bras nus, noueux
        so = Solid(np.minimum(J['sh_' + n], J['wr_' + n]) - .12, np.maximum(J['sh_' + n], J['wr_' + n]) + .12, .0075)
        body.arms(so, S, 1.16, .0, 1.08, side=n)
        a_, b_, w_ = J['sh_' + n], J['el_' + n], J['wr_' + n]
        so.ell(a_ * .45 + b_ * .55 + A([0, -.014, 0]), (.052, .054, .078), .03)
        so.ell(b_ * .70 + w_ * .30, (.054, .054, .070), .03)
        ar = so.mesh('bras'); decimate(ar, 1000)
        body.dominant_uv(ar, S, ['upperarm_' + n, 'forearm_' + n])
        k.add(ar, peau, ['clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4, keep=True)
    # tablier : bavette, pan de cuir, bretelles, ceinturon
    zb = J['hips'][2] + .035 * S.H
    bib = gear.bib(S, sh, zb - .01, J['chest'][2] + .055 * S.H, .150, .105, .007, .007, 12, 11)
    k.add(bib, cuir, ['hips', 'spine', 'chest'], den=1.1)
    pan = body.skirt(S, zb + .02, .50, .185, .235, (-.24, .24), 26, 9, .007, .010, 5, .07, 3, sq=(1, .90), freq=9)
    k.add(pan, cuir, body.skirt_bind(S, zb, 1.0), it=4)
    back = body.skirt(S, zb + .01, .66, .180, .215, (.27, .73), 20, 7, .006, .014, 6, .10, 8, sq=(1, .90), freq=8)
    k.add(back, laine, body.skirt_bind(S, zb, .9), it=4)
    b = gear.belt(S, pan, zb + .012, .050, .008, (0, .02, 0), inside=False)
    b[0] = b[0]
    k.add(b[0], cuir2, 'hips')
    k.add(b[1:], plaque, 'hips')
    for sx in (-1, 1):
        top = J['chest'][2] + .050 * S.H
        P = [(sx * .092, -.6, top), (sx * .10, -.35, top + .10), (sx * .10, -.02, top + .5), (sx * .08, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .11, .6, zb + .04)]
        t = body.bvh(sh)
        cen = lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)])
        q, nn = body.drape(t, geo.smooth_path(P, 30), cen, .008)
        k.add(geo.strap('bretelle', q, .034, .006, nn), cuir2, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(geo.rivet(q[0] + nn[0] * .006, nn[0], .012), plaque, 'chest')
    ro = gear.rope_coil(sh, J['chest'] + A([0, 0, .04]), (.78, .10, .62), 3, .0125, off=.020, n=36)
    k.add(ro, corde, ['spine', 'chest', 'clavicle_l'], it=4)
    pc, pr = gear.pouch(A([-.20, -.06, zb - .06]), (-1, -.35, 0), .085, .10, .05)
    k.add(pc, cuir2, 'hips'); k.add(pr, plaque, 'hips')
    for i in range(3):  # coins de mineur
        k.add(geo.xf(geo.box('coin', (0, 0, 0), (.012, .009, .055), .002, 1, taper=(.9, 2.0)), geo.M4(geo.R('Y', 6 * i - 4), (.165 + .012 * i, -.10 + .035 * i, zb - .05))), plaque, 'hips')
    # épaulière gauche, brassards
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'l', 3, .112, 1.10)):
        bd = {0: {'clavicle_l': .7, 'upperarm_l': .3}, 1: {'clavicle_l': .35, 'upperarm_l': .65}, 2: {'upperarm_l': 1.0}}[i]
        for o in (ob, rv):
            k.add(o, plaque, lambda P, bd=bd: dict(bd), it=0)
    for n in 'lr':
        k.add(body.fist(S, n, .0185, 1.13, tri=1150, thick=.002), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .46, 1.0, .061, .0, .004, 7, 14), bande, ['forearm_' + n, 'hand_' + n], it=2)
        k.add(gear.bracer(S, n, .50, .60, .065, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
        k.add(gear.bracer(S, n, .82, .92, .066, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
    # tête : crâne perdu dans la braise d'une lampe de mine, col de cuir rembourré
    k.add(gear.hood(S, False, -.024, .045, tri=1500, amp=.007, wide=1.08), coiffe, gear.HOOD_BIND(S), it=5)
    base, dome, bars, reste, f = lampe()
    k.add([gear.head_piece(S, o) for o in (base, dome)], fonte, 'head', den=1.3, keep=True)
    k.add([gear.head_piece(S, o) for o in bars], fonte, 'head', keep=True)
    k.add([gear.head_piece(S, o) for o in reste], plaque, 'head', keep=True)
    k.add(gear.head_piece(S, f), feu, 'head', keep=True)
    u = np.linspace(0, 1, 30, endpoint=False) * 2 * math.pi
    rows = [np.stack([J['neck'][0] + np.sin(u) * rr, J['neck'][1] + .006 - np.cos(u) * rr * .94, J['neck'][2] + z + 0 * u - .022 * np.cos(u)], 1) for rr, z in ((.150, -.050), (.158, -.022), (.152, .006), (.128, .020), (.104, .010))]
    k.add(geo.outward(geo.grid('bourrelet', A(rows), True, thick=.012)), coiffe, ['chest', 'neck', 'clavicle_l', 'clavicle_r'], it=3)
    # arme
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    ha, fe, ac, ga = pick()
    k.add(geo.xf(ha, M), bois, 'weapon_r')
    k.add(geo.xf(ga, M), cuir2, 'weapon_r')
    for o in fe:
        f = np.zeros(len(o.data.vertices)); geo.attr(o, 'fil', f)
        k.add(geo.xf(o, M), plaque, 'weapon_r', den=1.2)
    for o in ac:
        k.add(geo.xf(o, M), plaque, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(.40, geo.R('Y', 20)))
    P.tips = ((0, .76, 0, .03), (.31, .60, 0, .01), (-.17, .665, 0, .02))
    c = J['chest']
    # Manche tenu loin du ventre et coude gauche écarté : sinon l'avant-bras disparaît dans le torse.
    W = (A([-.19, -.33, c[2] - .25]), (.56, -.36, .74), (-.1, -1, -.35))
    L = (A([.30, -.22, c[2] - .20]), (0, -1, .1), (.3, -.1, -1))
    m = Moves(P, W, L, H, feet=((.02, -.12, 0), (-.03, .12, 0)), crouch=.026, lean=10, rest={'el_l': (.75, .25, -.60)})
    m.S = L
    out = {'Idle': m.idle(3.2, 1.0, 9)}
    out['Walk'] = m.gait(1.4, 1.12, .62, .10, bob=.013, sway=.020, twist=8, lean=11, arm=.022, limp=.03)
    m.around(out, (1.1, 1.06), (.95, .74), lean=11, arm=.010)
    Wr = (A([-.19, -.33, c[2] - .23]), (.52, -.50, .69), (-.1, -.95, -.45))
    out['Run'] = m.gait(3.6, .70, .37, .17, True, bob=.022, sway=.010, twist=12, lean=22, arm=.035, W=Wr, pitch=(-10, 52), drop=.055)
    # Coup de pic : armé haut à droite, impact exactement à la moitié du clip.
    up = (A([-.17, .03, c[2] + .56]), (.20, .72, .66), (.08, -.72, .69))
    up2 = (A([-.18, .07, c[2] + .55]), (.16, .86, .48), (.08, -.50, .86))
    hitp = (A([-.04, -.50, c[2] + .14]), (.10, -.90, .42), (-.15, -.40, -.88))
    low = (A([.03, -.48, c[2] - .02]), (.20, -.97, .10), (-.20, -.14, -.97))
    out['Attack_A'] = m.keyed(1.4, {
        'w': [(0, W), (.14, m.dw(W, (-.02, .03, .06), (-10, 0, 0))), (.32, up), (.42, up2, True), (.465, (A([-.13, -.30, c[2] + .50]), (.12, -.30, .93), (-.05, -.95, -.3))), (.50, hitp), (.56, low), (.66, (low[0] + A([.0, .02, -.015]), low[1], low[2])), (.84, m.dw(W, (.01, -.02, -.03))), (1, W, True)],
        'slide': [(0, (0,)), (.32, (-.10,)), (.42, (-.12,)), (.52, (-.20,)), (.68, (-.16,)), (1, (0,))],
        'hip': [(0, (0, 0, 0)), (.16, (0, .03, -.02)), (.40, (-.012, .055, .012)), (.50, (.015, -.10, -.035)), (.58, (.018, -.125, -.075)), (.72, (.01, -.10, -.05)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (-5, 0, -14)), (.50, (4, 0, 12)), (.60, (8, 0, 14)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (-10, 0, -10)), (.44, (-9, 0, -8)), (.52, (8, 0, 8)), (.62, (14, 0, 9)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.36, (-15, 0, -14)), (.43, (-14, 0, -12)), (.52, (9, 0, 14)), (.61, (16, 0, 16)), (.80, (4, 0, 2)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (14, 0, 16)), (.50, (-20, 0, -14)), (.62, (-26, 0, -18)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.36, (0, 0, 0), True), (.44, (0, -.09, .06)), (.50, (.01, -.17, 0), True), (.74, (.01, -.17, 0), True), (.86, (0, -.07, .04)), (.96, (0, 0, 0), True)],
        'fr_l': [(0, (0, 0, 0)), (.37, (0, 0, 0)), (.44, (-14, 0, 0)), (.505, (0, 0, 0)), (.74, (0, 0, 0)), (.86, (12, 0, 0)), (.96, (0, 0, 0))],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.52, (26, 0, 0)), (.66, (30, 0, 0)), (.9, (0, 0, 0))]})
    # Fauchage bas à deux mains.
    bk = (A([-.36, .02, c[2] - .02]), (-.80, .42, .42), (-.30, -.88, .30))
    fr = (A([-.02, -.52, c[2] - .08]), (-.25, -.93, .42), (.95, -.25, 0))
    en = (A([.26, -.34, c[2] + .02]), (.92, -.10, .20), (.05, .96, .1))
    out['Attack_B'] = m.keyed(1.4, {
        'w': [(0, W), (.34, bk), (.43, m.dw(bk, (-.01, .02, 0), (0, 0, -6)), True), (.50, fr), (.58, en), (.70, m.dw(en, (0, .02, 0), (0, 0, 6))), (1, W, True)],
        'slide': [(0, (0,)), (.3, (-.12,)), (.6, (-.14,)), (1, (0,))],
        'hip': [(0, (0, 0, 0)), (.40, (-.02, .04, -.03)), (.52, (.01, -.09, -.05)), (.62, (.015, -.09, -.05)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.40, (0, 0, -24)), (.52, (4, 0, 16)), (.62, (4, 0, 26)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.40, (2, 0, -16)), (.52, (6, 0, 12)), (.62, (6, 0, 18)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.40, (4, 0, -24)), (.52, (8, 0, 16)), (.63, (8, 0, 28)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.40, (-4, 0, 44)), (.52, (-8, 0, -20)), (.63, (-8, 0, -40)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.36, (0, 0, 0), True), (.44, (0, -.07, .05)), (.50, (0, -.13, 0), True), (.74, (0, -.13, 0), True), (.86, (0, -.05, .04)), (.96, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.54, (24, 0, 8)), (.70, (24, 0, 8)), (.9, (0, 0, 0))]})
    out['Hit'] = m.hit()
    out['Stagger'] = m.stagger()
    out['Death'] = m.death_back()
    out['Death_B'] = m.death_side(1.8, .030)
    out['Death_C'] = m.death_front(1.8, .050)
    # Achevé : il plante son pic, s'y cramponne, et meurt à genoux, pendu au manche.
    w0 = m.world(W)
    pk = lambda y, z, dy=-.10, x=-.10: (A([x, y, z]), (.04, dy, -1), (.1, -1, .1))
    out['Executed'] = m.planted(2.1, {**m.knees(.05, .20, .44),
        'el_r': [(0, (-.55, .45, -.75)), (.24, (-.55, .45, -.75)), (.62, (-.85, -.7, -.1)), (1, (-.85, -.7, -.1))],
        'el_l': [(0, (1, .05, -.45)), (.24, (1, .05, -.45)), (.62, (.85, -.7, -.1)), (1, (.85, -.7, -.1))],
        'w': [(0, w0), (.10, (w0[0] + A([-.05, .02, .12]), w0[1], w0[2])), (.24, pk(-.62, .95)), (.31, pk(-.62, .765), True), (.46, pk(-.61, .765, -.12)), (.64, pk(-.64, .765, -.10)), (.80, pk(-.67, .765, -.05), True), (1, pk(-.67, .765, -.05), True)],
        'slide': [(0, (0,)), (.10, (-.05,)), (.26, (-.56,)), (.8, (-.56,)), (1, (-.56,))],
        'hipr': [(0, (0, 0, 0)), (.08, (-8, 0, 8)), (.24, (6, 0, 0)), (.44, (4, 0, 0)), (.70, (14, 3, 0)), (.82, (13, 3, 0), True), (1, (13, 3, 0), True)],
        'spine': [(0, (0, 0, 0)), (.08, (-14, 0, 8)), (.24, (10, 0, 0)), (.44, (4, 0, 0)), (.70, (16, 4, 0)), (.82, (15, 4, 0), True), (1, (15, 4, 0), True)],
        'chest': [(0, (0, 0, 0)), (.07, (-18, 0, 12)), (.24, (12, 0, 0)), (.44, (4, 0, 0)), (.70, (14, 6, -4)), (.82, (12, 6, -4), True), (1, (12, 6, -4), True)],
        'head': [(0, (0, 0, 0)), (.06, (12, 0, -6)), (.14, (-24, 6, 12)), (.32, (10, 0, 0)), (.45, (20, 0, 0)), (.56, (-12, 0, 0)), (.72, (34, 10, 6)), (.80, (28, 12, 6)), (.88, (31, 12, 6), True), (1, (31, 12, 6), True)]})
    # Il ne se bat plus : le pic posé debout devant lui, les deux mains sur le manche, la tête basse.
    qt = lambda dz=0: (A([-.05, -.40, .80 + dz]), (.03, -.10, -1), (.1, -1, .1))
    out['Yield'] = m.planted(4.0, {
        'el_r': [(0, (-.8, .2, -.5)), (1, (-.8, .2, -.5))], 'el_l': [(0, (.9, .1, -.4)), (1, (.9, .1, -.4))],
        'w': [(0, qt()), (.5, qt(.004)), (1, qt())], 'slide': [(0, (-.50,)), (1, (-.50,))],
        'hip': [(0, (0, .01, 0)), (.5, (.006, .01, -.004)), (1, (0, .01, 0))],
        'spine': [(0, (2, 0, 0)), (.5, (3.2, 0, 0)), (1, (2, 0, 0))], 'chest': [(0, (6, 0, 0)), (.45, (3.5, 0, 0)), (1, (6, 0, 0))],
        'head': [(0, (24, 0, 3)), (.4, (21, 0, 0)), (.7, (25, 0, -3)), (1, (24, 0, 3))]}, loop=True)
    out['Entrance'] = m.rally(3.6, .70, 2, (A([-.22, -.10, c[2] + .46]), (.42, .10, .90), (-.05, -.98, .1)), None, 20, duty=.37, lift=.17, run=True, bob=.022, sway=.010, twist=12, lean=22, arm=.035, W=Wr, pitch=(-10, 52), drop=.055)
    return out
