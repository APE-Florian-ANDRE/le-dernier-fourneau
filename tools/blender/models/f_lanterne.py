"""Le Porte-lanterne : allumeur de galerie, long et voûté sous sa houppelande, qui tient à deux mains une perche où brûle une lanterne de mine."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate

A = np.array
LAMPE = (.20, 0, .80)      # milieu de la lanterne, repère d'arme : perche +Z, avant +X


def perche():
    """Perche à crosse, chaînon, et lanterne à huit barreaux."""
    zs = np.linspace(-.62, .98, 18)
    h = geo.sweep('perche', [(.005 * math.sin(z * 8), .004 * math.sin(z * 6 + 1), z) for z in zs], [.0155 + .002 * math.cos(z * 11) for z in zs], 9, (1.08, .94))
    x, _, z = LAMPE
    crosse = geo.sweep('crosse', geo.smooth_path([(0, 0, .93), (.02, 0, 1.06), (.11, 0, 1.11), (.19, 0, 1.075), (.20, 0, 1.03)], 14), np.linspace(.015, .009, 14), 8)
    frettes = [geo.lathe('frette', [(.019, q - .014), (.024, q - .009), (.024, q + .009), (.019, q + .014)], 12) for q in (.94, .60, -.60)]
    at = lambda o: geo.xf(o, geo.M4(np.eye(3), LAMPE))
    anneau = at(geo.sweep('anneau', [(.026 * math.cos(a), 0, .205 + .030 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 14)], .006, 6))
    toit = at(geo.lathe('toit', [(.104, .096), (.122, .100), (.124, .110), (.080, .140), (.050, .150), (.050, .172), (.060, .176), (.030, .192), (.0008, .196)], 24, thick=.006))
    fond = at(geo.lathe('fond', [(.0008, -.132), (.080, -.130), (.112, -.118), (.114, -.104), (.096, -.098)], 24, thick=.006))
    barres = [at(geo.sweep('barreau', [(math.sin(a) * (.100 + .010 * math.sin(math.pi * t)), math.cos(a) * (.100 + .010 * math.sin(math.pi * t)), -.104 + .206 * t) for t in np.linspace(0, 1, 6)], .0060, 6)) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    verre = at(geo.lathe('flamme', [(.040, -.098), (.076, -.070), (.086, -.010), (.074, .050), (.046, .092)], 20))
    return h, [crosse, *frettes, anneau, toit, fond, *barres], verre


def skel():
    return rig.human(H=1.92, shoulder=1.0, hunch=.55, girth=.92, stance=1.0, neck=.95)


def build():
    S = skel()
    J = S.j
    k = Kit('f_lanterne', 1024, S, 17500)
    fonte = mats.iron('fonte', (.12, .113, .108), rust=.52, wear=1.1, soot=.45, edge=.004)
    plaque = mats.iron('plaque', (.15, .14, .13), rust=.62, wear=1.2, soot=.4, edge=.004, blood=.15)
    cuir = mats.leather('tablier', (.105, .050, .027), wear=.6, soot=.30, mud=.6, edge=.006, burn=.8, blood=.25)
    cuir2 = mats.leather('bottes', (.050, .032, .022), wear=.8, soot=.4, mud=1.0, edge=.006)
    laine = mats.cloth('laine', (.085, .082, .070), weave=110, soot=.38, mud=.3)
    toile = mats.cloth('chausses', (.062, .054, .046), weave=130, twill=True, soot=.4, mud=1.0)
    coiffe = mats.leather('col', (.075, .045, .030), wear=.9, soot=.4, mud=.1, edge=.006)
    peau = mats2.skin('peau', (.270, .175, .135), age=.7, dirt=.9, red=.7, pallor=.22, scars=1.0)
    feu = sourd.lueur()
    bande = mats2.linen('bandes', (.27, .22, .155), soot=.6, blood=.4, band=.028)
    bois = mats.wood('manche', (.15, .085, .042), soot=.5, wear=.8)

    sh = body.shirt(S, .98, .016, belly=.004, to=.02, tri=3000, amp=.010)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .90, .010, tri=1700, to=.55), toile, ['hips', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r'])
    bt, so = body.boots(S, 1.0, top=.215, tri=950)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
    for n in 'lr':   # bras nus, noueux
        so = Solid(np.minimum(J['sh_' + n], J['wr_' + n]) - .12, np.maximum(J['sh_' + n], J['wr_' + n]) + .12, .0075)
        body.arms(so, S, .94, .0, 1.08, side=n)
        a_, b_, w_ = J['sh_' + n], J['el_' + n], J['wr_' + n]
        so.ell(a_ * .45 + b_ * .55 + A([0, -.014, 0]), (.041, .042, .066), .03)
        so.ell(b_ * .70 + w_ * .30, (.040, .040, .058), .03)
        ar = so.mesh('bras'); decimate(ar, 1000)
        body.dominant_uv(ar, S, ['upperarm_' + n, 'forearm_' + n])
        k.add(ar, peau, ['clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4, keep=True)
    # tablier : bavette, pan de cuir, bretelles, ceinturon
    zb = J['hips'][2] + .035 * S.H
    pan = body.skirt(S, zb + .03, .74, .158, .235, (0, 1), 60, 10, .006, .014, 8, .16, 4, sq=(1, .88), freq=11)
    k.add(pan, laine, body.skirt_bind(S, zb, 1.0), it=4)
    b = gear.belt(S, pan, zb + .012, .050, .008, (0, .02, 0), inside=False)
    b[0] = b[0]
    k.add(b[0], cuir2, 'hips')
    k.add(b[1:], plaque, 'hips')
    pc, pr = gear.pouch(A([-.20, -.06, zb - .06]), (-1, -.35, 0), .085, .10, .05)
    k.add(pc, cuir2, 'hips'); k.add(pr, plaque, 'hips')
    for n in 'lr':
        k.add(body.fist(S, n, .0165, 1.02, tri=1050, thick=.002), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .46, 1.0, .050, .0, .004, 7, 14), bande, ['forearm_' + n, 'hand_' + n], it=2)
        k.add(gear.bracer(S, n, .50, .60, .054, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
        k.add(gear.bracer(S, n, .82, .92, .055, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
    # tête : crâne perdu dans la braise d'une lampe de mine, col de cuir rembourré
    k.add(gear.hood(S, True, .024, .075, tri=2300, amp=.010, wide=1.10), laine, gear.HOOD_BIND(S), it=5)
    k.add(sourd.crane(S, -.003), cuir2, gear.HOOD_BIND(S), it=4, keep=True)
    k.add(sourd.braise(S, (.058, .080, .100)), feu, 'head', keep=True)
    k.add([gear.head_piece(S, geo.xf(geo.lathe('besicle', [(.022, -.004), (.034, -.002), (.035, .016), (.024, .022)], 16, thick=.003), geo.M4(geo.R('X', 90), (sx * .036, -.088, .012)))) for sx in (-1, 1)], plaque, 'head', keep=True)
    k.add([gear.head_piece(S, geo.xf(geo.lathe('verre', [(.0008, .010), (.025, .008)], 14), geo.M4(geo.R('X', 90), (sx * .036, -.088, .012)))) for sx in (-1, 1)], feu, 'head', keep=True)
    # arme
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    ha, fers, verre = perche()
    k.add(geo.xf(ha, M), bois, 'weapon_r')
    for o in fers:
        k.add(geo.xf(o, M), plaque, 'weapon_r', keep=True)
    k.add(geo.xf(verre, M), feu, 'weapon_r', keep=True)
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(-.34, geo.R('Y', 20)))
    P.tips = ((.10, 1.10, 0, .03), (.31, .70, 0, .02), (0, -.62, 0, .02))
    c = J['chest']
    # Perche presque droite, à sa droite : main droite en haut, gauche plus bas, lampe devant le front.
    W = (A([-.20, -.34, c[2] - .02]), (.04, -.13, 1), (.30, -1, -.1))
    L = (A([.26, -.20, c[2] - .24]), (0, -1, .1), (.3, -.1, -1))
    m = Moves(P, W, L, H, feet=((.02, -.12, 0), (-.03, .12, 0)), crouch=.026, lean=10, rest={'el_l': (.70, .35, -.65), 'el_r': (-.75, .35, -.45)})
    m.S = L
    out = {'Idle': m.idle(3.2, 1.0, 9)}
    out['Walk'] = m.gait(1.4, 1.12, .62, .10, bob=.013, sway=.020, twist=6, lean=13, arm=.022, limp=.05)
    m.around(out, (1.1, 1.06), (.95, .74), lean=11, arm=.010)
    Wr = (A([-.20, -.34, c[2] - .02]), (.05, -.30, .95), (.30, -.95, -.30))
    out['Run'] = m.gait(3.6, .70, .37, .17, True, bob=.022, sway=.010, twist=12, lean=22, arm=.035, W=Wr, pitch=(-10, 52), drop=.055)
    # Coup de perche : il l'arme sur sa droite, la lampe balaie devant lui, impact à la moitié du clip.
    bk = (A([-.34, -.10, c[2] + .04]), (-.70, .30, .62), (-.55, -.80, -.2))
    fr = (A([-.08, -.46, c[2] + .02]), (-.10, -.92, .38), (.95, -.10, 0))
    en = (A([.10, -.42, c[2] + .02]), (.72, -.62, .32), (.62, .75, 0))
    corps = {
        'hip': [(0, (0, 0, 0)), (.40, (-.02, .04, -.02)), (.52, (.01, -.07, -.03)), (.62, (.015, -.07, -.035)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.40, (0, 0, -18)), (.52, (3, 0, 12)), (.62, (3, 0, 20)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.40, (0, 0, -12)), (.52, (4, 0, 9)), (.62, (4, 0, 14)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.40, (0, 0, -16)), (.52, (6, 0, 10)), (.63, (6, 0, 18)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.40, (-2, 0, 32)), (.52, (-8, 0, -14)), (.63, (-8, 0, -28)), (1, (0, 0, 0), True)]}
    out['Attack_A'] = m.keyed(1.3, {'w': [(0, W), (.32, bk), (.43, m.dw(bk, (-.01, .02, 0), (0, 0, -5)), True), (.50, fr), (.58, en), (.70, m.dw(en, (0, .02, 0))), (1, W, True)], **corps})
    # Appel : la perche monte à bout de bras.
    up = (A([-.18, -.26, c[2] + .30]), (.02, -.06, 1), (.30, -1, -.1))
    out['Attack_B'] = m.keyed(1.6, {'w': [(0, W), (.30, up), (.50, m.dw(up, (0, 0, .03)), True), (.70, up), (1, W, True)],
        'chest': [(0, (0, 0, 0)), (.40, (-12, 0, 0)), (.65, (-12, 0, 0), True), (1, (0, 0, 0), True)], 'spine': [(0, (0, 0, 0)), (.40, (-8, 0, 0)), (.65, (-8, 0, 0), True), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.40, (8, 0, 0)), (.65, (8, 0, 0), True), (1, (0, 0, 0), True)]})
    out['Hit'] = m.hit()
    out['Stagger'] = m.stagger()
    out['Death'] = m.death_back()
    out['Death_B'] = m.death_side(1.8, .030)
    out['Death_C'] = m.death_front(1.8, .050)
    # Achevé : il plante son pic, s'y cramponne, et meurt à genoux, pendu au manche.
    w0 = m.world(W)
    pk = lambda y, z, dy=0., x=-.12: (A([x, y, z]), (.02, dy, 1), (.3, -1, 0))
    out['Executed'] = m.planted(2.1, {**m.knees(.05, .20, .44),
        'el_r': [(0, (-.55, .45, -.75)), (.24, (-.55, .45, -.75)), (.62, (-.85, -.7, -.1)), (1, (-.85, -.7, -.1))],
        'el_l': [(0, (1, .05, -.45)), (.24, (1, .05, -.45)), (.62, (.85, -.7, -.1)), (1, (.85, -.7, -.1))],
        'w': [(0, w0), (.10, (w0[0] + A([-.03, .02, .06]), w0[1], w0[2])), (.26, pk(-.52, .90)), (.34, pk(-.52, .82), True), (.64, pk(-.54, .74, -.10)), (.80, pk(-.55, .70, -.16), True), (1, pk(-.55, .70, -.16), True)],
        'slide': [(0, (0,)), (.10, (-.05,)), (.26, (-.56,)), (.8, (-.56,)), (1, (-.56,))],
        'hipr': [(0, (0, 0, 0)), (.08, (-8, 0, 8)), (.24, (6, 0, 0)), (.44, (4, 0, 0)), (.70, (14, 3, 0)), (.82, (13, 3, 0), True), (1, (13, 3, 0), True)],
        'spine': [(0, (0, 0, 0)), (.08, (-14, 0, 8)), (.24, (10, 0, 0)), (.44, (4, 0, 0)), (.70, (16, 4, 0)), (.82, (15, 4, 0), True), (1, (15, 4, 0), True)],
        'chest': [(0, (0, 0, 0)), (.07, (-18, 0, 12)), (.24, (12, 0, 0)), (.44, (4, 0, 0)), (.70, (14, 6, -4)), (.82, (12, 6, -4), True), (1, (12, 6, -4), True)],
        'head': [(0, (0, 0, 0)), (.06, (12, 0, -6)), (.14, (-24, 6, 12)), (.32, (10, 0, 0)), (.45, (20, 0, 0)), (.56, (-12, 0, 0)), (.72, (34, 10, 6)), (.80, (28, 12, 6)), (.88, (31, 12, 6), True), (1, (31, 12, 6), True)]})
    out['Entrance'] = m.rally(3.6, .70, 2, (A([-.18, -.26, c[2] + .28]), (.02, -.06, 1), (.30, -1, -.1)), None, 20, duty=.37, lift=.17, run=True, bob=.022, sway=.010, twist=12, lean=22, arm=.035, W=Wr, pitch=(-10, 52), drop=.055)
    return out
