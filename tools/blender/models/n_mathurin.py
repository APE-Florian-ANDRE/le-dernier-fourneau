"""Mathurin, mineur qui a ôté son masque : grand, voûté, crâne ras, plomb figé dans les oreilles, marques de fonte aux joues, les mains vides."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push
from lib.talk import act, at

A = np.array


def skel():
    S = rig.human(H=1.84, shoulder=1.12, hunch=.30, girth=1.06, stance=1.08)
    return S, face.Face(S, width=1.05, jaw=1.10, chin=1.06, nose=1.08, nosew=1.12, bridge=1.05, brow=1.12, cheek=.96, lips=.90, eye=.98, open=.80, age=.50, hollow=.62, tilt=-.02, browh=.96)


def moves(S):
    P = Human(S)
    H = S.H
    # Une main : où, vers quoi pointe le pouce, vers quoi pointent les doigts.
    W = (A([-.262, -.070, .455 * H]), (.25, -.96, .05), (.06, -.12, -.99))
    L = (A([.262, -.070, .455 * H]), (-.25, -.96, .05), (-.06, -.12, -.99))
    return Moves(P, W, L, H, feet=((.012, -.045, 0), (-.014, .040, 0)), fyaw=(11, -13), crouch=.022, lean=8), W, L


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_mathurin', 1024, S, 10300)
    peau = mats2.skin('peau', (.400, .255, .195), age=.55, dirt=.80, red=.55, pallor=.25, scars=.9, stubble=.55, stubble_col=(.12, .10, .085))
    oeil = mats2.eye('oeil', (.120, .150, .165))
    poi = mats2.hair('cheveux', (.075, .060, .048), grey=.08, freq=950)
    plb = mats.iron('plomb', (.155, .158, .165), rust=.05, wear=.7, soot=.35, edge=.002)
    laine = mats.cloth('laine', (.185, .155, .110), weave=120, soot=.40, mud=.35)
    toile = mats.cloth('chausses', (.062, .056, .050), weave=130, twill=True, soot=.4, mud=1.0)
    cuir = mats.leather('tablier', (.095, .050, .029), wear=.8, soot=.35, mud=.6, edge=.006, burn=.7)
    cuir2 = mats.leather('bottes', (.050, .033, .023), wear=.8, soot=.4, mud=1.0, edge=.006)
    fer = mats.iron('boucles', (.15, .14, .13), rust=.6, wear=1.1, soot=.4, edge=.003)
    bande = mats2.linen('bandes', (.27, .22, .155), soot=.6, blood=.15, band=.028)

    k.add(F.skin(5000), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poi, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(poil.brow_tufts(F, 14, .012, .0013, 6), poi, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .0034, .010, -.074, 520, .0008, side=-.007), F.M), poi, 'head')
    k.add(sourd.plomb(S, x=.079, y=.014, z=-.004, r=.019, seed=6, tri=360), plb, 'head', keep=True)
    for n in 'lr':
        k.add(face.hand(S, n, 1.12, curl=(18, 26, 20), tri=760), peau, 'hand_' + n)

    sh = body.shirt(S, 1.04, .020, belly=.006, to=.62, tri=2300, amp=.008, seed=91)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    for n in 'lr':
        so = Solid(np.minimum(J['el_' + n], J['wr_' + n]) - .14, np.maximum(J['sh_' + n], J['wr_' + n]) + .10, .0075)
        body.arms(so, S, 1.02, .0, 1.06, side=n)
        ar = so.mesh('bras'); decimate(ar, 640)
        body.dominant_uv(ar, S, ['upperarm_' + n, 'forearm_' + n])
        k.add(ar, peau, ['upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4)
        k.add(gear.bracer(S, n, .60, .90, .043, .0, .003, 6, 14), bande, 'forearm_' + n, it=2)
    zb = J['hips'][2] + .035 * H
    k.add(gear.bib(S, sh, zb - .01, J['chest'][2] + .050 * H, .140, .100, .007, .007, 12, 92), cuir, ['hips', 'spine', 'chest'], den=1.1)
    pan = body.skirt(S, zb + .02, .50, .170, .220, (-.24, .24), 26, 9, .007, .010, 5, .07, 93, sq=(1, .90), freq=9)
    k.add(pan, cuir, body.skirt_bind(S, zb, 1.0), it=4)
    k.add(body.skirt(S, zb + .01, .62, .165, .205, (.27, .73), 20, 7, .006, .014, 6, .10, 94, sq=(1, .90), freq=8), laine, body.skirt_bind(S, zb, .9), it=4)
    b = gear.belt(S, pan, zb + .012, .048, .007, (0, .02, 0), inside=False)
    k.add(b[0], cuir2, 'hips'); k.add(b[1:], fer, 'hips')
    t = body.bvh(sh)
    cen = lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)])
    for sx in (-1, 1):
        top = J['chest'][2] + .046 * H
        P = [(sx * .086, -.6, top), (sx * .094, -.35, top + .10), (sx * .094, -.02, top + .5), (sx * .076, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .10, .6, zb + .04)]
        q, nn = body.drape(t, geo.smooth_path(P, 30), cen, .008)
        k.add(geo.strap('bretelle', q, .032, .006, nn), cuir2, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(geo.rivet(q[0] + nn[0] * .006, nn[0], .011), fer, 'chest')
    # col de cuir où se vissait le masque, resté ouvert
    a = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    c = J['neck'] * .72 + J['head'] * .28
    co = geo.sweep('col', np.stack([np.sin(a) * .092, -np.cos(a) * .088, -.016 + .016 * np.clip(-np.cos(a), 0, 1) - .024 * np.clip(np.cos(a), 0, 1) ** 2], 1) + c, .021, 8, (1.6, .7), up=(0, 0, 1), closed=True)
    body.folds(co, .0025, 24, (1, 1, 3), 5)
    k.add(co, cuir, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    k.add(body.trousers(S, .98, .013, tri=1300, amp=.006, seed=95), toile, rig.LOWER)
    bt, so = body.boots(S, 1.10, top=.215, tri=680)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
    finish(k, lambda arm: write_all(arm, S, clips(S)), quality=43)


def clips(S):
    m, W, L = moves(S)
    H = S.H
    out = {'Idle': act(m, 7.4, {'head': [(0, (6, 0, 0)), (1.8, (8, 0, 14), True), (3.2, (8, 0, 15), True), (4.4, (13, 0, -8), True), (5.8, (12, 0, -8), True), (7.0, (6, 0, 0))]}, blinks=(1.2, 3.6, 5.9), sway=.8, look=1.4)}
    # Au feu : les deux paumes tendues, le visage dessus.
    fw = (A([-.150, -.400, .590 * H]), (.97, -.10, .10), (.10, -.84, .53))
    fl = (A([.150, -.400, .590 * H]), (-.97, -.10, .10), (-.10, -.84, .53))
    out['Warm'] = act(m, 6.0, {'w': [(0, fw), (2.0, at(fw, (.02, -.02, .02)), True), (4.0, at(fw, (-.01, .01, -.01)), True), (5.6, fw)], 's': [(0, fl), (2.4, at(fl, (-.02, .01, -.01)), True), (4.2, at(fl, (.01, -.02, .02)), True), (5.6, fl)],
                               'chest': [(0, (6, 0, 0)), (3, (8, 0, 0)), (5.8, (6, 0, 0))], 'head': [(0, (12, 0, 0)), (2.6, (16, 0, 3), True), (4.4, (14, 0, -4), True), (5.8, (12, 0, 0))]}, blinks=(1.6, 4.1), sway=.4, look=.6)
    # Il en retient un : les deux mains serrées à hauteur d'épaule, le poids en arrière, et l'autre qui tire.
    gw = (A([-.135, -.410, .770 * H]), (.20, .10, .97), (.42, -.88, .02))
    gl = (A([.135, -.410, .770 * H]), (-.20, .10, .97), (-.42, -.88, .02))
    out['Hold'] = act(m, 1.6, {'w': [(0, gw), (.35, at(gw, (-.02, .05, -.02))), (.75, at(gw, (.02, -.01, .015))), (1.15, at(gw, (.01, .04, -.01))), (1.5, gw)], 's': [(0, gl), (.35, at(gl, (-.02, .05, .01))), (.75, at(gl, (.02, -.01, -.015))), (1.15, at(gl, (-.01, .04, .01))), (1.5, gl)],
                               'hipr': [(0, (0, 0, 0)), (.4, (0, 2, 4)), (1.1, (0, -2, -4)), (1.5, (0, 0, 0))], 'chest': [(0, (9, 0, 0)), (.35, (4, 0, 4)), (.75, (10, 0, -3)), (1.15, (5, 0, -4)), (1.5, (9, 0, 0))], 'head': [(0, (-2, 0, 0)), (.4, (6, 0, 8)), (1.1, (4, 0, -7)), (1.5, (-2, 0, 0))]}, blinks=(.9,), sway=.3, look=.2)
    # Il n'entend pas, il ne parle pas : l'oreille, le sol, la main ouverte.
    ore = (A([-.150, -.105, .870 * H]), (.15, .95, -.20), (.20, .15, .96))
    sol = (A([-.215, -.350, .500 * H]), (.95, -.10, .05), (.05, -.62, -.78))
    don = (A([-.170, -.400, .610 * H]), (-.95, -.10, .15), (.12, -.97, .15))
    out['Talk'] = act(m, 6.8, {'w': [(0, W), (.7, ore), (1.7, at(ore, (.005, 0, -.008)), True), (2.6, sol), (3.5, at(sol, (.04, -.03, 0)), True), (4.4, don), (5.4, at(don, (0, -.02, .01)), True), (6.4, W)],
        'head': [(0, (4, 0, 0)), (.8, (2, 0, 10)), (1.7, (2, 0, 10)), (2.7, (16, 0, -6)), (3.6, (17, 0, -4)), (4.5, (-2, 0, 0)), (5.5, (-1, 0, 0)), (6.5, (4, 0, 0))],
        'chest': [(0, (0, 0, 0)), (2.8, (6, 0, -3)), (3.6, (6, 0, -3)), (4.6, (0, 0, 0)), (6.4, (0, 0, 0))]}, blinks=(1.1, 3.0, 5.0), sway=.6, look=.8)
    # Salut : la main à plat sur le cœur.
    coe = (A([-.060, -.235, .715 * H]), (-.15, -.10, .98), (.95, .05, .20))
    out['Greet'] = act(m, 2.8, {'w': [(0, W), (.7, coe, True), (1.7, coe, True), (2.6, W)], 'head': [(0, (4, 0, 0)), (.8, (-2, 0, 0)), (1.3, (14, 0, 0)), (1.9, (4, 0, 0)), (2.6, (4, 0, 0))], 'chest': [(0, (0, 0, 0)), (1.3, (5, 0, 0)), (2.4, (0, 0, 0))]}, blinks=(.4, 1.3), look=.4, sway=.4)
    out['Walk'] = m.gait(1.15, 1.14, .64, .070, bob=.012, sway=.018, twist=6, lean=9, arm=.075, roll=2.0, nod=1.4, pitch=(-14, 34), drop=.022, ease=.004)
    out['Run'] = m.gait(2.6, .78, .42, .13, True, bob=.020, sway=.010, twist=10, lean=16, arm=.12, pitch=(-10, 48), drop=.045)
    out['Hit'] = m.hit()
    out['Stagger'] = m.stagger()
    out['Death'] = m.death_back()
    out['Death_B'] = m.death_side(1.8, .030)
    out['Death_C'] = m.death_front(1.8, .050)
    return out
