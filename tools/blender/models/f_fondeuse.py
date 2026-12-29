"""Ysaure, la Fondeuse : grande et sèche sous son mantelet brûlé, visage perdu derrière un écran de coulée, tresse de cendre, et une poche de fonte pleine au bout d'un long manche."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.rig import unit
from lib.sdf import Solid, decimate, push

A = np.array
POCHE = .98                # milieu de la poche le long du manche ; elle s'ouvre vers +X, l'avant du repère d'arme


def poche():
    """Manche forgé, anneau porteur, poche à deux becs et métal en fusion."""
    zs = np.linspace(-.74, .74, 20)
    st = geo.sweep('manche', [(0, 0, z) for z in zs], [.019 + .0016 * math.cos(z * 13) for z in zs], 9)
    fers = [geo.lathe('frette', [(.021, q - .016), (.029, q - .010), (.029, q + .010), (.021, q + .016)], 12) for q in (-.72, -.30, .22, .70)]
    pommeau = geo.sweep('oeil', [(0, math.cos(a) * .045, math.sin(a) * .045 - .785) for a in np.linspace(0, 6.283, 14, endpoint=False)], .013, 7, up=(1, 0, 0), closed=True)
    # tout ce qui suit est tourné autour de Z puis couché : Z devient l'avant +X
    at = lambda o: geo.xf(o, geo.M4(geo.R('Y', 90), (0, 0, POCHE)))
    anneau = at(geo.sweep('anneau', [(math.cos(a) * .222, math.sin(a) * .222, .0) for a in np.linspace(0, 6.283, 30, endpoint=False)], .017, 7, up=(0, 0, 1), closed=True))
    so = Solid((-.29, -.29, -.24), (.29, .29, .19), .0085)
    so.revolve(geo.smooth_path([(.0, -.200, 0), (.110, -.196, 0), (.158, -.165, 0), (.178, -.090, 0), (.194, .020, 0), (.204, .120, 0), (.214, .138, 0)], 26)[:, :2], .015)
    for sy in (-1, 1):   # becs verseurs
        so.cone((0, sy * .185, .128), (0, sy * .258, .150), .042, .026, .02)
        so.cone((0, sy * .17, .165), (0, sy * .275, .176), .030, .018, .004, op='sub')
    cu = so.mesh('poche')
    push(cu, lambda P, N: .0045 * body.NZ(P, 11, 3) - .010 * np.maximum(body.NZ(P + 4, 12, 2) - .45, 0) * 2)
    decimate(cu, 2600); geo.axisuv(cu, (0, 0, -.2), (0, 0, .2), .2)
    croute = [geo.sweep('coulure', geo.smooth_path([(math.sin(a) * .205, math.cos(a) * .205, .135), (math.sin(a) * .222, math.cos(a) * .222, .07), (math.sin(a) * .205, math.cos(a) * .205, .07 - L)], 8), [.016, .015, .013, .012, .011, .010, .013, .008], 6)
              for a, L in ((.12, .16), (-.16, .10), (3.05, .13), (3.35, .20), (1.4, .06))]
    metal = at(geo.lathe('metal', [(.0008, .098), (.090, .101), (.170, .096), (.196, .090)], 26))
    return st, [*fers, pommeau, anneau], [at(cu), *map(at, croute)], metal


def skel():
    return rig.human(H=2.62, shoulder=1.10, hunch=.42, girth=1.02, stance=1.0, arm=1.05, neck=.85)


def ecran():
    """Écran de coulée (repère de tête de 1,80 m) : tôle bombée du front au sternum, une seule fente."""
    out = []
    for z0, z1, n in ((-.150, -.002, 9), (.011, .134, 12)):
        rows = []
        for t in np.linspace(0, 1, n):
            z = z0 + (z1 - z0) * t
            r = (.118 + .012 * math.cos((z + .02) * 9) + .020 * max(0, (-.05 - z) / .1)) * math.sqrt(max(.02, 1 - max(0, (z - .045) / .090) ** 2.2))
            rows.append([(math.sin(a) * r * .92, -math.cos(a) * r - .012 - .010 * max(0, (-.04 - z) / .1), z - .030 * (1 - math.cos(a)) * (z < 0)) for a in np.linspace(-1.32, 1.32, 25)])
        g = geo.outward(geo.grid('ecran', A(rows), thick=.006))
        out.append(g)
    return out


def build():
    S = skel()
    J, H = S.j, S.H
    k = Kit('f_fondeuse', 2048, S, 28000)
    fonte = mats.iron('fonte', (.115, .108, .104), rust=.45, wear=1.3, soot=.5, edge=.006)
    croute = mats.iron('croute', (.085, .076, .072), rust=.70, wear=.6, soot=.9, edge=.004)
    ecr = mats.iron('ecran', (.17, .155, .145), rust=.55, wear=1.4, soot=.5, edge=.006, blood=.1)
    lai = mats.bronze('laiton', (.42, .26, .11), patina=.35, soot=.45, edge=.003)
    cuir = mats.leather('tablier', (.135, .062, .030), wear=.8, soot=.35, mud=.5, edge=.008, burn=1.0)
    cuir2 = mats.leather('mantelet', (.060, .036, .024), wear=.9, soot=.45, mud=.2, edge=.007, burn=.8)
    laine = mats.cloth('laine', (.150, .128, .092), weave=120, soot=.45, mud=.2)
    robe = mats.cloth('jupe', (.050, .058, .064), weave=150, twill=True, soot=.4, mud=.9)
    bande = mats2.linen('bandes', (.30, .24, .16), soot=.7, blood=.3, band=.035)
    cendre = mats2.rope('tresse', (.26, .235, .205), turns=26, soot=.6)
    peau = mats2.skin('peau', (.30, .20, .155), age=.6, dirt=.9, red=.6, pallor=.3, scars=1)
    feu = sourd.lueur(scale=.7)

    sh = body.shirt(S, 1.0, .020, belly=.0, chest=1.02, to=.95, tri=3600, amp=.011, seed=12, vox=.011)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .95, .014, tri=1500, seed=6, vox=.012), robe, rig.LOWER)
    bt, so = body.boots(S, 1.05, top=.24, tri=1000, vox=.009)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
    zb = J['hips'][2] + .04 * H
    # jupe longue fendue, puis tablier de cuir brûlé jusqu'aux tibias
    k.add(body.skirt(S, zb + .03, .52, .205, .350, (.17, .83), 48, 13, .008, .022, 9, .16, 8, sq=(1, .90), freq=12), robe, body.skirt_bind(S, zb, 1.0), it=5)
    k.add(body.skirt(S, zb + .05, .40, .225, .330, (-.20, .20), 34, 15, .013, .010, 5, .18, 3, sq=(1, .92), freq=9), cuir, body.skirt_bind(S, zb, 1.0), it=5)
    k.add(gear.bib(S, sh, zb - .02, J['chest'][2] + .13, .150, .105, off=.014, thick=.010, seed=2), cuir, ['hips', 'spine', 'chest'], it=4)
    b = gear.belt(S, sh, zb + .05, .075, .011, (0, .03, 0), off=.030)
    k.add(b[0], cuir2, 'hips'); k.add(b[1:], lai, 'hips')
    # moules à lingots pendus à la hanche gauche, pinces à droite
    for i, (x, y, ln) in enumerate(((.235, -.13, .16), (.262, .0, .24), (.225, .13, .19))):
        P = [(x, y, zb + .03), (x * 1.07, y * 1.05, zb + .03 - ln)]
        ch, _ = geo.chain(P, .040, .026, .0042, 8, 5)
        k.add(ch, fonte, body.skirt_bind(S, zb, 1.0), it=0)
        lg = Solid((-.05, -.05, -.10), (.05, .05, .10), .006); lg.box((0, 0, 0), (.030, .040, .080), .008, 0); lg.box((.026, 0, 0), (.014, .026, .064), .004, .004, op='sub')
        lo = lg.mesh('moule'); decimate(lo, 320)
        k.add(geo.xf(lo, geo.M4(geo.R('Z', -18 * (i - 1)), A(P[1]) + A([.006, 0, -.095]))), croute, body.skirt_bind(S, zb, 1.0), it=0)
    pc, pr = gear.pouch(A([-.225, -.07, zb - .06]), (-1, -.35, 0), .105, .125, .06)
    k.add(pc, cuir2, 'hips'); k.add(pr, lai, 'hips')
    # gants de coulée montant au coude, sanglés
    for n in 'lr':
        k.add(body.fist(S, n, .021, 1.16, tri=1400, thick=.005), cuir2, 'hand_' + n)
        k.add(gear.bracer(S, n, .22, 1.02, .066, .008, .030, 9, 20), cuir2, ['forearm_' + n, 'hand_' + n], it=2)
        for q in (.42, .74):
            k.add(gear.bracer(S, n, q, q + .06, .080, .005, .0, 3, 18), lai if q < .5 else fonte, 'forearm_' + n)
    for o, rv in gear.pauldron(S, 'l', 4, .150, 1.20, thick=.009, spread=105, tilt=18):
        k.add(o, fonte, 'upperarm_l'); k.add(rv, lai, 'upperarm_l')
    # mantelet, col, cou
    k.add(gear.cape(S, J['chest'][2] - .16, (.12, .88), .105, .285, 46, 11, .20, 5, (1.05, .88), 6, .016, .009, 9), cuir2, gear.cape_bind(S), it=4)
    k.add(gear.hood(S, True, .020, .060, tri=2100, amp=.009, wide=1.02, vox=.010), cuir2, gear.HOOD_BIND(S), it=5)
    k.add(sourd.crane(S, -.003), peau, gear.HOOD_BIND(S), it=4, keep=True)
    k.add(sourd.braise(S, (.060, .084, .100)), feu, 'head', keep=True)
    for g in ecran():
        k.add(gear.head_piece(S, g), ecr, 'head', den=1.4, keep=True)
    k.add([gear.head_piece(S, geo.xf(geo.lathe('pivot', [(.0008, .014), (.018, .012), (.022, .0), (.022, -.008)], 14), geo.M4(geo.R('Y', sx * 90), (sx * .112, -.020, .030)))) for sx in (-1, 1)], lai, 'head', keep=True)
    k.add(gear.head_piece(S, geo.sweep('bandeau', [(math.sin(a) * .116, -math.cos(a) * .124, .034 + .012 * math.cos(a)) for a in np.linspace(1.3, 2 * math.pi - 1.3, 22)], .0085, 6, (1, 2.0))), fonte, 'head', keep=True)
    # tresse de cendre, jusqu'aux reins
    c, r = gear.hc(S)
    P = geo.smooth_path([c + A([.02, r[1] * 1.1, -.04]), J['neck'] + A([.05, .19, .02]), J['chest'] + A([.07, .235, .06]), J['spine'] + A([.06, .225, .06]), J['hips'] + A([.05, .235, .10])], 26)
    k.add(geo.sweep('tresse', P, [.036 + .009 * math.sin(i * 2.1) - .015 * i / 26 for i in range(26)], 9), cendre, gear.cape_bind(S), it=3)
    k.add(geo.sweep('lien', P[-4:-1], [.030, .032, .030], 8), lai, gear.cape_bind(S), it=0)
    # arme
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    st, fers, corps, metal = poche()
    k.add(geo.xf(st, M), fonte, 'weapon_r')
    for o in fers:
        k.add(geo.xf(o, M), fonte, 'weapon_r')
    k.add(geo.xf(corps[0], M), croute, 'weapon_r', den=1.2, keep=True)
    for o in corps[1:]:
        k.add(geo.xf(o, M), croute, 'weapon_r')
    k.add(geo.xf(metal, M), feu, 'weapon_r', keep=True)
    finish(k, lambda arm: write_all(arm, S, clips(S)), quality=84)


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(-.36, geo.R('Y', 20)))
    P.tips = ((.14, .98, 0, .20), (-.20, .98, 0, .12), (0, -.80, 0, .03))
    c = J['chest']
    # Repos : manche en travers du corps, la poche bas devant elle à droite, ouverte vers le ciel.
    W = (A([-.27, -.36, c[2] - .30]), (-.34, -.86, -.38), (-.16, -.34, .92))
    L = (A([.36, -.26, c[2] - .30]), (0, -1, .1), (.3, -.1, -1))
    m = Moves(P, W, L, H, feet=((.02, -.10, 0), (-.03, .11, 0)), crouch=.024, lean=9, rest={'el_l': (.70, .45, -.60), 'el_r': (-.75, .45, -.45)})
    out = {'Idle': m.idle(3.8, 1.2, 9)}
    out['Walk'] = m.gait(1.4, 1.30, .63, .080, bob=.012, sway=.020, twist=6, lean=10, arm=.012, pitch=(-13, 32))
    m.around(out, (1.15, 1.24), (1.0, .90), lean=9, arm=.008)
    out['Run'] = m.gait(3.0, .88, .44, .13, True, bob=.016, sway=.012, twist=9, lean=19, arm=.018, pitch=(-10, 48), drop=.045)
    pas = {'foot_l': [(0, (0, 0, 0)), (.36, (0, 0, 0), True), (.43, (0, -.06, .05)), (.50, (.01, -.12, 0), True), (.76, (.01, -.12, 0), True), (.86, (0, -.05, .035)), (.97, (0, 0, 0), True)]}
    # Balayage : la poche file de sa droite vers sa gauche, à hauteur de hanche.
    bk = (A([-.40, -.10, c[2] - .10]), (-.90, .10, .20), (-.05, -.55, .80))
    fr = (A([-.10, -.48, c[2] - .14]), (-.16, -.98, .02), (.25, -.20, .94))
    en = (A([.12, -.44, c[2] - .12]), (.80, -.60, .06), (.10, .20, .97))
    out['Attack_A'] = m.keyed(1.8, {
        'w': [(0, W), (.32, bk), (.42, m.dw(bk, (-.01, .02, 0), (0, 0, -6)), True), (.50, fr), (.58, en), (.70, m.dw(en, (.01, .02, 0), (0, 0, 8))), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.38, (-.015, .035, -.02)), (.50, (.01, -.06, -.035)), (.62, (.015, -.065, -.045)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.38, (0, 0, -18)), (.50, (3, 0, 10)), (.62, (4, 0, 20)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (-3, 0, -12)), (.50, (5, 0, 8)), (.62, (6, 0, 14)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (-4, 0, -16)), (.50, (7, 0, 10)), (.62, (8, 0, 18)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (2, 0, 34)), (.50, (-8, 0, -14)), (.62, (-8, 0, -30)), (1, (0, 0, 0), True)], **pas})
    # Versée : la poche monte devant elle, puis bascule et se vide à terre.
    up = (A([-.10, -.36, c[2] + .10]), (.0, -.74, .67), (0, -.62, .78))
    ve = (A([-.08, -.52, c[2] - .02]), (.0, -.97, -.22), (.30, -.16, -.94))
    out['Attack_B'] = m.keyed(2.2, {
        'w': [(0, W), (.30, up), (.41, m.dw(up, (0, .015, .02), (-7, 0, 0)), True), (.46, (A([-.09, -.46, c[2] + .06]), (.0, -.96, .28), (.55, -.24, .80))), (.50, ve), (.66, m.dw(ve, (0, -.01, -.02)), True), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.38, (0, .04, .0)), (.50, (0, -.06, -.045)), (.66, (0, -.065, -.055)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.38, (-11, 0, 0)), (.50, (10, 0, 0)), (.66, (13, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.38, (-13, 0, 0)), (.50, (12, 0, 0)), (.66, (15, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.38, (12, 0, 0)), (.50, (-14, 0, 0)), (.66, (-18, 0, 0)), (1, (0, 0, 0), True)], **pas})
    # Puisée : penchée sur le feu, elle remplit sa poche, puis la relève à 90 % du clip.
    pl = (A([-.08, -.52, c[2] - .16]), (.0, -.90, .42), (.36, -.40, .84))
    dp = [(0, W), (.14, m.dw(pl, (0, .06, .06)))]
    for i in range(6):
        dp.append((.24 + .10 * i, m.dw(pl, (0, -.012 * (i % 2), -.012 * (i % 2)), (0, 0, 9 * (-1) ** i))))
    out['Draw'] = m.keyed(2.8, {
        'w': [*dp, (.84, pl), (.90, m.dw(up, (0, 0, -.05))), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.16, (0, -.03, -.050)), (.82, (0, -.035, -.058)), (.90, (0, .02, -.01)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.16, (12, 0, 0)), (.82, (15, 0, 0)), (.90, (-8, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.16, (13, 0, 0)), (.40, (17, 3, 0)), (.62, (14, -3, 0)), (.82, (17, 0, 0)), (.90, (-10, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.16, (-6, 0, 0)), (.40, (-4, 6, 8)), (.62, (-4, -6, -8)), (.82, (-6, 0, 0)), (.90, (10, 0, 0)), (1, (0, 0, 0), True)], **pas})
    out['Hit'] = m.hit(.5)
    out['Stagger'] = m.stagger(2.4)
    out['Death'] = m.death_front(3.0, .038)
    out['Entrance'] = m.rally(3.0, .88, 3, (A([-.10, -.36, c[2] + .06]), (.0, -.74, .67), (0, -.62, .78)), None, 14, duty=.44, lift=.13, run=True, bob=.016, sway=.012, twist=9, lean=19, arm=.018, pitch=(-10, 48), drop=.045)
    return out
