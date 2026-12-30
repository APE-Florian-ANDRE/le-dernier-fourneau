"""Blaise, de la galerie éboulée : trapu, calotte de cuir et lampe éteinte au front, veste de travail blanche de poussière, sa barre à mine pour canne."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import push
from lib.talk import act, at, speech

A = np.array


def calotte(F):
    """Calotte de cuir épais, ourlet roulé ; au front, une petite lampe de fer, éteinte."""
    ob = poil.cap(F, .0130, .050, .010, 760, .0002, 20, side=.030, name='calotte')
    push(ob, lambda Q, N: (.0022 * body.NZ(Q, 22, 3)).astype(np.float32))
    W = F.o['width']
    u = np.linspace(0, 2 * math.pi, 44, endpoint=False)
    ou = geo.sweep('ourlet', np.stack([np.sin(u) * (.0745 * W + .014), .014 - np.cos(u) * .1065, .052 + .010 * np.cos(u)], 1), .0072, 7, (1.0, 1.5), up=(0, 0, 1), closed=True)
    M = geo.M4(p=(0, -.110, .082))
    lamp = [geo.xf(geo.lathe('lampe', [(.0, -.020), (.019, -.020), (.021, -.012), (.017, .006), (.020, .012), (.013, .020), (.006, .024), (.0, .024)], 14), M),
            geo.sweep('bec', [(0, -.122, .092), (0, -.134, .100), (0, -.142, .110)], [.0060, .0046, .0036], 7)]
    return [ob, ou], lamp


def moves(S, F):
    P = Human(S)
    P.extra = F.extra()
    H = S.H
    W = (A([-.250, -.270, .600 * H]), (.02, -.03, 1.0), (.30, -.95, -.05))
    L = (A([.175, -.120, .560 * H]), (-.55, -.70, .20), (-.50, -.10, -.85))
    return Moves(P, W, L, H, feet=((.012, -.050, 0), (-.010, .034, 0)), fyaw=(14, -17), crouch=.020, lean=6), W, L


def skel():
    S = rig.human(H=1.70, shoulder=1.06, hunch=.22, girth=1.08, stance=1.05)
    return S, face.Face(S, width=1.05, jaw=1.08, chin=1.0, nose=1.08, nosew=1.12, bridge=1.0, brow=1.08, cheek=1.02, lips=.95, eye=.97, open=.84, age=.62, hollow=.30, tilt=.04, browh=1.0)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_blaise', 1024, S, 12800)
    peau = mats2.skin('peau', (.44, .265, .190), age=.6, dirt=.85, red=.35, stubble=.8, stubble_col=(.20, .18, .16))
    oeil = mats2.eye('oeil', (.110, .135, .090))
    poi = mats2.hair('cheveux', (.150, .120, .095), grey=.5, freq=950)
    fer = mats.iron('barre', (.17, .165, .160), rust=.45, wear=1.0, soot=.5, edge=.003)
    gamb = mats.cloth('gambison', (.190, .165, .125), weave=130, soot=.35, mud=.6, var=.7)
    tab = mats.leather('tablier', (.090, .054, .030), wear=.9, soot=.5, mud=.8, edge=.004)
    linge = mats.cloth('linge', (.300, .270, .220), weave=170, soot=.25, mud=.25, var=.5)
    toile = mats.cloth('chausses', (.070, .066, .062), weave=150, twill=True, soot=.4, mud=.8)
    cuir = mats.leather('cuir', (.065, .038, .022), wear=.8, soot=.4, mud=.8, edge=.004)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.4, edge=.002)
    bois = mats.wood('hampe', (.170, .105, .055), soot=.4, wear=.9, edge=.003)

    k.add(F.skin(5000), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poi, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(poil.brow_tufts(F, 14, .012, .0013, 6), poi, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .008, .026, -.085, 460, .0032, side=-.010), F.M), poi, 'head')
    c1, lamp = calotte(F)
    for o in c1:
        k.add(geo.xf(o, F.M), cuir, 'head')
    k.add([geo.xf(o, F.M) for o in lamp], fer, 'head', it=0)
    k.add(face.hand(S, 'l', 1.08, curl=(26, 36, 28), tri=740), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0165, 1.08, tri=800)), peau, 'hand_r')

    # gambison matelassé : piqûres verticales, basques jusqu'à mi-cuisse
    sh = body.shirt(S, 1.0, .024, belly=.0, to=1.02, tri=2000, amp=.004, seed=71)
    c0 = J['chest']
    push(sh, lambda Q, N: (.0042 * np.abs(np.sin(np.arctan2(Q[:, 0], -(Q[:, 1] - c0[1])) * 11)) * (np.abs(Q[:, 0]) < .19)).astype(np.float32))
    k.add(sh, gamb, rig.UPPER, soft=.2, it=4)
    zb = J['hips'][2] + .045 * H
    k.add(body.skirt(S, zb + .03, .385 * H, .160, .215, (.030, .970), 44, 7, .010, .012, 9, .010, 7, sq=(1, .90), freq=6, flare=.5), gamb, body.skirt_bind(S, zb, 1.0), it=4)
    # tablier de cuir, court
    for fr in (True,):
        k.add(gear.bib(S, sh, zb - .010, J['chest'][2] + .128 * H, .150, .112, off=.009, thick=.004, front=fr, seed=72 + fr, tear=.020), tab, ['hips', 'spine', 'chest'], soft=.3, it=3)
    for n in 'lr':
        k.add(gear.bracer(S, n, .42, .90, .040, .004, .005), cuir, 'forearm_' + n, it=1)
    # col montant et écharpe de laine
    b = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    c = J['neck'] * .50 + J['head'] * .50
    es = geo.sweep('echarpe', np.stack([np.sin(b) * .072, -np.cos(b) * .074, .009 * np.sin(b * 2 + 1) - .014 * np.cos(b)], 1) + c, .024, 9, (1.35, .8), up=(0, 0, 1), closed=True)
    body.folds(es, .0035, 26, (1, 1, 3), 3)
    k.add(es, linge, ['neck', 'head', 'chest'], soft=.8, it=6)
    co = geo.sweep('col', np.stack([np.sin(b) * .094, -np.cos(b) * .090 - .010 * np.clip(np.cos(b), 0, 1), -.034 + .020 * np.clip(-np.cos(b), 0, 1) - .026 * np.clip(np.cos(b), 0, 1) ** 2], 1) + c, .023, 8, (1.7, .6), up=(0, 0, 1), closed=True)
    k.add(co, gamb, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    g = gear.belt(S, sh, zb + .012, .048, .007, off=.013)
    k.add(g[0], cuir, 'hips'); k.add(g[1:], lait, 'hips')
    pc, pr = gear.pouch(A([.186, -.040, zb - .055]), (1, -.45, 0), .085, .10, .050)
    k.add(pc, cuir, 'hips'); k.add(pr, lait, 'hips')
    # chausses et bottes
    tr = body.trousers(S, .92, .009, tri=1150, amp=.006, seed=73, to=.74)
    k.add(tr, toile, rig.LOWER)
    bt, so = body.boots(S, 1.05, top=.200, tri=620)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    # la barre à mine : fer rond, une pointe forgée en bas, un plat en haut ; réglée pour toucher le sol au repos
    m, W, L = moves(S, F)
    Mw = m.p(m.base())['weapon_r'] @ S.b['weapon_r'].M
    zg = float(Mw[2, 3]) / float(Mw[2, 1])
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    z = np.linspace(-zg + .006, .420, 22)
    st = geo.sweep('barre', np.stack([.002 * np.sin(z * 5), 0 * z, z], 1), np.interp(z, [-zg, -zg + .10, .36, .420], [.0060, .0150, .0150, .0120]), 9)
    k.add(geo.xf(st, M), fer, 'weapon_r')
    k.add(geo.xf(geo.sweep('plat', [(0, 0, .400), (0, 0, .440), (0, 0, .475)], [.0140, .0150, .0130], 8, (1.7, .45)), M), fer, 'weapon_r', it=0)
    finish(k, lambda arm: write_all(arm, S, clips(S, F)), quality=66)


def clips(S, F):
    m, W, L = moves(S, F)
    H = S.H
    Wm = m.world(W)
    # Repos : le poids sur la barre, une main au ventre, il regarde le ciel puis sa jambe.
    out = {'Idle': act(m, 7.0, {'w': [(0, Wm)], 'head': [(0, (0, 0, 0)), (1.4, (-3, 0, 20), True), (2.8, (-3, 0, 22), True), (3.9, (15, 0, -6), True), (5.0, (15, 0, -6), True), (6.0, (2, 0, -3))],
                                'chest': [(0, (0, 0, 0)), (1.6, (0, 0, 5)), (2.9, (0, 0, 5)), (4.0, (4, 0, -2)), (5.1, (4, 0, -2)), (6.2, (0, 0, 0))]}, blinks=(.7, 2.3, 3.7, 5.6), sway=.7, look=1.6, monde='w')}
    o1 = (A([.235, -.340, .620 * H]), (.60, -.70, .20), (-.10, -.60, .79))
    o2 = (A([.330, -.300, .700 * H]), (.45, -.55, .70), (.60, -.70, -.05))
    bas = (A([.190, -.300, .500 * H]), (.10, -.70, -.70), (-.90, .10, -.30))
    out['Talk'] = act(m, 6.2, {'w': [(0, Wm)],
        's': [(0, L), (.6, o1), (1.1, at(o1, (.02, -.02, .03))), (1.8, o2, True), (2.5, at(o2, (.01, -.01, .02)), True), (3.3, o1), (3.9, bas, True), (4.5, at(bas, (0, -.01, -.03)), True), (5.5, L)],
        'head': [(0, (0, 0, 0)), (.8, (4, 0, 3)), (1.8, (-4, 0, 16)), (2.5, (-3, 0, 15)), (3.4, (4, 3, 0)), (4.0, (12, 0, -4)), (4.6, (11, 0, -4)), (5.5, (0, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.8, (-1, 0, 5)), (2.6, (-1, 0, 5)), (4.0, (4, 0, -2)), (5.4, (0, 0, 0))]}, blinks=(1.0, 2.9, 4.3, 5.7), jaw=speech(6.2, 31, 10), sway=.6, look=1.3, monde='w')
    # Deux doigts à la lampe éteinte.
    sal = (A([.140, -.190, .905 * H]), (-.30, -.55, .78), (-.86, .10, .42))
    out['Greet'] = act(m, 2.6, {'w': [(0, Wm)], 's': [(0, L), (.4, at(L, (.05, -.12, .18), (-.35, -.60, .70), (-.70, -.45, .20))), (.8, sal, True), (1.2, sal, True), (1.55, at(sal, (.09, -.10, -.02), (-.10, -.55, .83), (-.55, -.45, .55))), (2.4, L)],
        'head': [(0, (0, 0, 0)), (.6, (-5, 0, 0)), (1.1, (7, 0, 2)), (1.7, (0, 0, 0)), (2.4, (0, 0, 0))]}, blinks=(.5, 2.0), jaw=[(0, (0,)), (1.1, (0,)), (1.25, (8,)), (1.45, (0,))], look=.6, sway=.4, monde='w')
    # Marche : court, retenu, la barre portée juste au-dessus du sol.
    out['Walk'] = m.gait(.72, 1.12, .66, .042, bob=.012, sway=.018, twist=4, lean=6, arm=.016, roll=3.0, nod=1.8, pitch=(-10, 26), W=at(W, (0, 0, .035 * H)), drop=.024, ease=.004)
    return out
