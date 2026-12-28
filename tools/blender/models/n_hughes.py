"""Hughes, le charretier : grand et voûté, bonnet de laine, moustache, pelisse de mouton retournée, longe de mule enroulée au poing."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import coords, decimate, push
from lib.talk import act, at, poser, speech

A = np.array


def beanie(F):
    """Bonnet tricoté : calotte à côtes, revers roulé, pompon affaissé."""
    ob = poil.cap(F, .0135, .058, -.030, 900, .0004, 30, side=.026, name='bonnet')
    P = coords(ob).astype(float)
    a = np.arctan2(P[:, 0], P[:, 1] - .014)
    push(ob, lambda Q, N: (.0016 * np.sin(a * 34) + .0030 * body.NZ(Q, 22, 2)).astype(np.float32))
    W = F.o['width']
    u = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    z = np.interp(np.cos(u), [-1, 0, 1], [-.020, .026, .056])   # haut sur le front, bas sur la nuque
    k = np.sqrt(np.clip(1 - ((z - .034) / .10) ** 2, .1, 1))
    ring = np.stack([np.sin(u) * (.0745 * W + .015) * k, .014 - np.cos(u) * (.0925 + .015) * k, z], 1)
    rv = geo.sweep('revers', ring, .0155 + .0014 * np.sin(u * 3), 10, (1.65, .62), up=(0, 0, 1), closed=True)
    push(rv, lambda Q, N: (.0013 * np.sin(np.arctan2(Q[:, 0], Q[:, 1] - .014) * 40)).astype(np.float32))
    # pompon qui retombe vers l'arrière
    pp = geo.sweep('pompon', geo.smooth_path([(.002, .050, .128), (.006, .074, .132), (.010, .097, .120)], 8), [.006, .018, .026, .030, .030, .026, .017, .005], 10, up=(0, 0, 1))
    push(pp, lambda Q, N: (.0050 * body.NZ(Q, 80, 2)).astype(np.float32))
    return [ob, rv, pp]


def longe():
    """Longe enroulée, repère du poing : le grip suit Y, la corde pend vers +X. Rend la corde et la boucle du licol."""
    out = []
    for i in range(5):
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
        L, w = .150 + .012 * (i % 3), .062 + .006 * ((i * 2) % 3)
        P = np.stack([L - L * np.cos(a), np.sin(a) * w * (1 - .28 * np.cos(a)), (i - 2) * .0085 + .006 * np.sin(a * 2 + i) * (1 - np.cos(a)) / 2], 1)
        out.append(geo.sweep('longe', P, .0060, 6, up=(0, 0, 1), closed=True))
    # le bout libre pend plus bas que les boucles
    q = geo.smooth_path([(.0, .030, .022), (.08, .058, .030), (.20, .052, .026), (.33, .040, .012), (.42, .046, .004)], 22)
    out.append(geo.sweep('longe', q, [.0060] * 19 + [.0095, .0095, .006], 6))
    a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    an = geo.sweep('anneau', np.stack([.445 + .020 * np.cos(a), .046 + .020 * np.sin(a), .004 + 0 * a], 1), .0034, 6, up=(0, 0, 1), closed=True)
    return geo.join(out, 'longe'), an


def skel():
    S = rig.human(H=1.86, shoulder=.97, hunch=.24, girth=.96, stance=1.05)
    return S, face.Face(S, width=1.02, jaw=1.10, chin=1.12, nose=1.22, nosew=1.22, bridge=1.10, brow=1.15, cheek=1.05, lips=.80, eye=.96, open=.80, age=.55, hollow=.45, tilt=.10, browh=1.2)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_hughes', 1024, S, 12800)
    peau = mats2.skin('peau', (.43, .235, .160), age=.6, dirt=.25, red=.85, stubble=.75, stubble_col=(.10, .075, .055))
    oeil = mats2.eye('oeil', (.075, .105, .120))
    poi = mats2.hair('moustache', (.150, .105, .070), grey=.45, freq=950)
    bonn = mats.cloth('bonnet', (.200, .045, .026), weave=120, soot=.3, mud=.1, var=.6)
    pel = mats.leather('pelisse', (.185, .108, .058), wear=.75, soot=.40, mud=.55, crack=.7, edge=.005)
    lain = mats2.hair('laine', (.250, .215, .165), freq=520)
    ech = mats.cloth('echarpe', (.175, .115, .035), weave=140, soot=.3, mud=.2)
    toile = mats.cloth('chausses', (.060, .056, .052), weave=150, twill=True, soot=.4, mud=.8)
    cuir = mats.leather('cuir', (.055, .034, .022), wear=.8, soot=.4, mud=.9, edge=.004)
    corde = mats2.rope('corde', (.27, .20, .115), turns=80, soot=.3)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.4, edge=.002)

    k.add(F.skin(5200), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poi, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(poil.brow_tufts(F, 14, .014, .0014, 6), poi, 'head', keep=True)
    # cheveux courts sous le bonnet, favoris, moustache tombante
    k.add(geo.xf(poil.cap(F, .006, .020, -.082, 420, .0030, side=-.012), F.M), poi, 'head')
    rg, T = np.random.default_rng(12), []
    for sx in (-1, 1):
        for i in range(8):
            q = i / 7
            z = F.mz + .0185 - .006 * q
            T.append(face.lock([(sx * (.002 + .010 * q), -.1065 + .003 * q, z), (sx * (.020 + .006 * q), -.1025 + .004 * q, z - .008), (sx * (.036 + .004 * q), -.090 + .006 * q, z - .024), (sx * (.040 + .007 * q), -.083 + .003 * q, z - .046 - .012 * rg.random())], .0066, 5, .72, up=(0, -1, 0), pts=8))
        for i in range(4):
            q = i / 3
            T.append(face.lock(F.lay([(sx * .070, -.030 + .016 * q, .020), (sx * .072, -.030 + .016 * q, -.010), (sx * .068, -.030 + .014 * q, -.040 - .010 * rg.random())], .002), .0062, 4, .5, up=(sx, -.4, 0), pts=6))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), poi, 'head', keep=True, it=0)
    for o in beanie(F):
        k.add(geo.xf(o, F.M), bonn, 'head')
    k.add(face.hand(S, 'l', 1.10, tri=760), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0165, 1.10, tri=820)), peau, 'hand_r')

    # pelisse : cuir dehors, laine au col, aux poignets et au bas
    sh = body.shirt(S, 1.0, .020, belly=.012, to=1.04, tri=2000, amp=.007, seed=21)
    k.add(sh, pel, rig.UPPER, soft=.2, it=4)
    zb = J['hips'][2] + .045 * H
    zj = .335 * H
    k.add(body.skirt(S, zb + .03, zj, .160, .240, (.025, .975), 44, 8, .009, .010, 7, .012, 4, sq=(1, .90), freq=5, flare=.5), pel, body.skirt_bind(S, zb, 1.0), it=4)
    u = np.linspace(.030, .970, 46) * 2 * math.pi
    r = .240 + .010 * np.sin(u * 7 + 4)
    ou = geo.sweep('ourlet', np.stack([J['hips'][0] + np.sin(u) * r, J['hips'][1] - np.cos(u) * r * .90, zj + .012 + .006 * np.sin(u * 5)], 1), .019, 7, (1.0, .72), up=(0, 0, 1))
    push(ou, lambda P, N: (.0050 * body.NZ(P, 60, 2)).astype(np.float32))
    k.add(ou, lain, body.skirt_bind(S, zb, 1.0), it=2, soft=.3)
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        M = geo.look(e + (w - e) * .875, w - e, (0, 1, 0))
        cu = geo.sweep('poignet', np.stack([np.cos(a) * .041, np.sin(a) * .041, 0 * a], 1), .0165, 8, (2.2, 1.0), up=(0, 0, 1), closed=True)
        push(cu, lambda P, N: (.0040 * body.NZ(P, 70, 2)).astype(np.float32))
        k.add(geo.xf(cu, M), lain, 'forearm_' + n, it=0)
    # patte de boutonnage et boutons de corne
    t = body.bvh(sh)
    q = [body.onto(t, (.020, -1, z), (0, 1, 0), .003) for z in np.linspace(zb + .03, J['chest'][2] + .085 * H, 11)]
    q = [h for h in q if h]
    k.add(geo.strap('patte', [h[0] for h in q], .050, .006, [h[1] for h in q]), pel, ['hips', 'spine', 'chest'], it=2)
    k.add([geo.rivet(h[0] + h[1] * .006, h[1], .0115) for h in q[2::2]], lait, ['hips', 'spine', 'chest'], it=0)
    # grand col de laine et écharpe dedans
    c = J['neck'] * .82 + J['head'] * .18
    a = np.linspace(0, 2 * math.pi, 34, endpoint=False)
    bk = np.clip(-np.cos(a), 0, 1)
    fr = np.clip(np.cos(a), 0, 1)
    P = np.stack([np.sin(a) * .100, -np.cos(a) * .094 - .012 * fr, .010 + .026 * bk - .050 * fr ** 2], 1) + c
    co = geo.sweep('col', P, .034 + .008 * bk, 12, (1.45, .75), up=(0, 0, 1), closed=True)
    body.folds(co, .005, 22, (1, 1, 1.6), 5)
    push(co, lambda P, N: (.0060 * body.NZ(P, 46, 2)).astype(np.float32))
    k.add(co, lain, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    c2 = J['neck'] * .42 + J['head'] * .58
    P = np.stack([np.sin(a) * .066, -np.cos(a) * .070, .012 * np.sin(a * 2 + 1) - .016 * np.cos(a)], 1) * (H / 1.75) + c2
    es = geo.sweep('echarpe', P, .027 + .003 * np.sin(a * 5), 11, (1.30, .80), up=(0, 0, 1), closed=True)
    body.folds(es, .0035, 26, (1, 1, 3.0), 2)
    k.add(es, ech, ['neck', 'head', 'chest'], soft=.8, it=6)
    # ceinture large, sacoche, couteau de charretier
    b = gear.belt(S, sh, zb + .012, .056, .007, off=.012)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], lait, 'hips')
    pc, pr = gear.pouch(A([.178, -.050, zb - .060]), (1, -.45, 0), .095, .11, .055)
    k.add(pc, cuir, 'hips'); k.add(pr, lait, 'hips')
    # jambes : chausses, bandes molletières, gros souliers
    k.add(body.trousers(S, .93, .010, tri=1100, amp=.007, seed=22, to=.72), toile, rig.LOWER)
    bt, so = body.boots(S, 1.06, top=.235, tri=640)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    M = S.b['weapon_r'].M
    co, an = longe()
    k.add(geo.xf(co, M), corde, 'weapon_r', it=0); k.add(geo.xf(an, M), lait, 'weapon_r', it=0)
    finish(k, lambda arm: write_all(arm, S, clips(S, F)), quality=70)


def clips(S, F):
    P = poser(S, F)
    H = S.H
    # Repos : la longe pend au poing droit, la main gauche tient la ceinture.
    W = (A([-.265, -.070, .432 * H]), (-.10, -.97, -.10), (-.12, .08, -.99))
    L = (A([.190, -.130, .545 * H]), (-.45, -.75, .30), (-.60, -.20, -.75))
    m = Moves(P, W, L, H, feet=((.010, -.030, 0), (-.012, .035, 0)), fyaw=(13, -17), crouch=.012, lean=4)
    nu = (A([.150, -.055, .870 * H]), (-.55, -.15, .80), (-.80, .45, -.40))
    # Il regarde la route par où la mule est partie, puis hausse les épaules.
    out = {'Idle': act(m, 6.6, {'head': [(0, (0, 0, 0)), (1.6, (2, 0, 26), True), (3.0, (3, 0, 28), True), (4.0, (9, 0, 2)), (5.2, (2, 0, -8))],
                                'chest': [(0, (0, 0, 0)), (1.8, (0, 0, 7)), (3.2, (0, 0, 7)), (4.4, (2, 0, 0))],
                                'w': [(0, W), (3.6, W, True), (4.1, at(W, (0, -.02, .035))), (4.6, W)]}, blinks=(.6, 2.2, 3.6, 5.4), sway=.9, look=2)}
    o1 = (A([.255, -.350, .620 * H]), (.85, -.35, .30), (.05, -.92, .20))
    o2 = (A([.190, -.380, .700 * H]), (.45, -.30, .84), (.05, -.95, -.25))
    rt = (A([.350, -.260, .720 * H]), (.35, -.10, .93), (.75, -.62, .10))
    out['Talk'] = act(m, 6.0, {
        's': [(0, L), (.55, o1), (1.0, at(o1, (.02, -.02, .03))), (1.5, o2), (1.9, at(o2, (0, -.02, -.04))), (2.6, rt, True), (3.3, at(rt, (.01, -.01, .01)), True), (4.0, o1), (4.8, L), (5.5, L)],
        'w': [(0, W), (1.4, at(W, (.0, -.03, .02))), (2.8, W), (4.2, at(W, (0, -.04, .03))), (5.2, W)],
        'head': [(0, (0, 0, 0)), (.6, (5, 0, -3)), (1.3, (-3, -3, 3)), (1.9, (6, 0, 0)), (2.7, (-2, 0, 18)), (3.3, (-1, 0, 17)), (4.0, (6, 3, -3)), (4.7, (-2, -3, 3)), (5.4, (4, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.2, (2, 0, -3)), (2.8, (-1, 0, 7)), (3.9, (3, 0, -2)), (5.2, (0, 0, 0))]}, blinks=(.9, 2.3, 3.9, 5.2), jaw=speech(6.0, 11, 10), sway=.8, look=1.5)
    # Deux doigts au bonnet, un signe de tête.
    sal = (A([.110, -.150, .905 * H]), (-.30, -.60, .74), (-.86, .10, .42))
    out['Greet'] = act(m, 2.6, {'s': [(0, L), (.35, at(L, (.04, -.10, .16), (-.35, -.60, .70), (-.70, -.45, .20))), (.75, sal, True), (1.15, sal, True), (1.45, at(sal, (.07, -.10, -.01), (-.10, -.55, .83), (-.55, -.45, .55))), (2.4, L)],
        'head': [(0, (0, 0, 0)), (.6, (-4, 0, 0)), (1.0, (9, 0, 2)), (1.5, (-1, 0, 0)), (2.4, (0, 0, 0))], 'chest': [(0, (0, 0, 0)), (.9, (4, 0, 0)), (1.6, (0, 0, 0)), (2.4, (0, 0, 0))]}, blinks=(.4, 2.0), jaw=[(0, (0,)), (1.1, (0,)), (1.25, (8,)), (1.4, (2,)), (1.55, (7,)), (1.8, (0,))], look=.8)
    # Marche : grand pas de route, usé, le poing lourd de corde.
    out['Walk'] = m.gait(.95, 1.16, .63, .052, bob=.012, sway=.014, twist=5, lean=5, arm=.034, roll=2.4, nod=1.5, pitch=(-14, 32), drop=.026, ease=.004, Sl=(A([.255, -.060, .455 * H]), (-.12, -.98, .02), (-.08, -.12, -.99)))
    return out
