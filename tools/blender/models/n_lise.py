"""Lise, la guetteuse : capuche de laine, longue écharpe rouge, gambison piqué, corne d'alarme en bandoulière."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.rig import unit
from lib.sdf import coords
from lib.talk import act, at, piece, poser, speech, tend

A = np.array


def scarf(S, tour=2, r=.030, y=0.0, z=0.0, seed=0, fall=(.42, .30), e=1.0):
    """Écharpe : deux tours boudinés autour du cou et deux pans tombants."""
    J, H = S.j, S.H
    c = J['neck'] * .55 + J['head'] * .45 + A([0, y - .012, z])
    out = []
    for i in range(tour):
        a = np.linspace(0, 2 * math.pi, 30, endpoint=False)
        q = np.stack([np.sin(a) * (.066 + .008 * i) * e, -np.cos(a) * (.074 + .010 * i) * e, .020 * (i - .4) - .020 * np.cos(a + .5 * i) * (1 - i * .7) + .005 * np.sin(a * 3 + i + seed)], 1) * (H / 1.7) + c
        rr = r * (1 + .16 * np.sin(a * 2 + i) + .10 * np.sin(a * 5 + i * 2)) * (H / 1.7)
        ob = geo.sweep('echarpe', q, rr, 14, (.62, 1.15), up=(0, 0, 1), closed=True)
        body.folds(ob, .0035, 26, (1, 1, 3.2), seed + i)
        out.append(ob)
    return out, c


def skel():
    S = rig.human(H=1.70, shoulder=.90, hunch=.05, girth=.86, stance=1.0)
    # ardoise de guet et sa craie : à la ceinture, ou en main
    z = S.j['hips'][2] - .075
    piece(S, 'ardoise', geo.M4(geo.R('Z', 40) @ geo.R('X', -8), (.128, -.168, z)), 'l', geo.M4(geo.R('Z', -90) @ geo.R('X', 90), (.095, .015, .026)))
    piece(S, 'craie', geo.M4(geo.R('Z', 40) @ geo.R('X', -8), (.128, -.168, z)), 'r', geo.M4(geo.R('Y', 118), (.098, .018, -.020)) @ geo.M4(p=(-.060, .010, -.020)))
    return S, face.Face(S, width=.95, jaw=.90, chin=.90, nose=.92, nosew=.88, brow=.62, cheek=1.15, lips=1.12, eye=1.06, open=.92, browz=.002, browh=.8, hollow=.2)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_lise', 1024, S, 16500)
    peau = mats2.skin('peau', (.47, .285, .205), age=.12, dirt=.10, red=.50, stubble_col=(.045, .024, .015))
    oeil = mats2.eye('oeil', (.085, .125, .070))
    poil = mats2.hair('cheveux', (.075, .030, .015), freq=1400)
    laine = mats.cloth('capuche', (.052, .062, .060), weave=150, soot=.25, mud=.2)
    gamb = mats.cloth('gambison', (.150, .125, .090), weave=170, soot=.3, mud=.35)
    rouge = mats.cloth('echarpe', (.150, .022, .015), weave=140, soot=.3, mud=.1)
    toile = mats.cloth('chausses', (.058, .048, .040), weave=160, twill=True, soot=.3, mud=.9)
    cuir = mats.leather('cuir', (.085, .044, .024), wear=.7, soot=.3, mud=.5, edge=.004)
    fer = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.4, edge=.002)
    corne = mats2.horn('corne', (.30, .235, .165), soot=.25, mud=0)

    k.add(F.skin(5600), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poil, 'lid_' + n, den=.6, keep=True, it=0)
    for e, n in zip(F.eyes(), 'rl'):
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(F.brows(n=38, r=.0006), poil, 'head', keep=True)
    # mèches échappées de la capuche
    rg, T = np.random.default_rng(8), []
    for sx in (-1, 1):
        for i in range(12):
            q = i / 11
            e = rg.normal(0, .003, 2)
            pts = [(sx * (.004 + .040 * q), -.070 + .030 * q, .094 - .018 * q), (sx * (.030 + .032 * q), -.080 + .040 * q, .070 - .020 * q), (sx * (.054 + .016 * q), -.070 + .040 * q, .030 - .020 * q),
                   (sx * (.062 + .010 * q + e[0]), -.052 + .030 * q, -.020 - .015 * q), (sx * (.060 + .010 * q + e[1]), -.045 + .024 * q, -.060 - .03 * rg.random())]
            T.append(face.lock(F.lay(pts, .0035 + .0025 * (i % 3)), .0052, 4, .55, up=(sx * .5, -1, .3), pts=8))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), poil, 'head', keep=True, it=0)
    for n in 'lr':
        k.add(face.hand(S, n, .94, tri=850), peau, 'hand_' + n)
    # vêtements
    sh = body.shirt(S, .98, .013, chest=1.0, to=.94, tri=2900, amp=.006, seed=4)
    k.add(sh, gamb, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .98, .008, tri=1500, amp=.006, seed=5, to=.55), toile, rig.LOWER)
    bt, so = body.boots(S, 1.0, top=.24, tri=720)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
        k.add(gear.bracer(S, n, .42, .98, .040, .004, .003, 5, 16), cuir, 'forearm_' + n)
    zb = J['hips'][2] + .045 * H
    k.add(body.skirt(S, zb + .03, .395 * H, .142, .215, (.03, .97), 48, 9, .008, .012, 8, .03, 6, sq=(1, .86), freq=6), gamb, body.skirt_bind(S, zb, 1.0), it=4)
    b = gear.belt(S, sh, zb + .012, .040, .006, off=.012)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], fer, 'hips')
    pc, pr = gear.pouch(A([.150, -.055, zb - .055]), (1, -.4, 0), .075, .09, .045)
    k.add(pc, cuir, 'hips'); k.add(pr, fer, 'hips')
    # capuche, cape, écharpe
    k.add(gear.hood(S, True, .017, .070, tri=2000, amp=.006, seed=11, open_=1.10, wide=1.30), laine, gear.HOOD_BIND(S), it=5)
    k.add(gear.cape(S, .40 * H, (.19, .81), .070, .235, 30, 11, .05, 3, waves=9, wave=.026, thick=.006, freq=8, y=.028), laine, gear.cape_bind(S), it=4)
    tr, c = scarf(S, r=.034, y=-.016, z=.010, e=1.42)
    for o in tr:
        k.add(o, rouge, ['neck', 'head', 'chest'], soft=.8, it=8)
    ts = body.bvh(sh)
    for i, (x, L) in enumerate(((.030, .40), (.062, .30))):
        z = np.linspace(c[2] - .010, c[2] - .010 - L, 13)
        y = [min((body.onto(ts, (x, -1, q), (0, 1, 0)) or (A([0, -.10, 0]),))[0][1], c[1] - .055) for q in z]
        y = np.minimum(y, np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid')) - .016 - .012 * i
        w = .034 + .006 * np.sin(np.linspace(0, 5, 13) + i)
        hem = geo.ragged(np.linspace(0, 1, 9), i, .025, 7)
        g = np.stack([np.stack([x + .012 * i + np.linspace(-1, 1, 9) * w[a] + .010 * math.sin(a * .5), y[a] + .005 * np.sin(np.linspace(0, 9, 9) + i + a * .15), z[a] + hem * (a == 12)], 1) for a in range(13)])
        k.add(geo.outward(geo.grid('pan', g, thick=.006)), rouge, ['chest', 'spine', 'hips'], it=6)
    # corne d'alarme
    st = body.wrap_strap(sh, J['chest'] + A([0, .01, .02]), (.66, 0, .75), 0, 1, .026, .004, (0, 0, 0), 38, .010)
    k.add(st, cuir, ['spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
    P = geo.smooth_path([(-.150, -.030, zb + .070), (-.178, -.075, zb + .035), (-.186, -.135, zb + .040), (-.170, -.185, zb + .085)], 16)
    k.add(geo.sweep('corne', P, np.linspace(.0085, .031, 16), 14, up=(1, 0, 0)), corne, ['hips', 'spine'], it=0)
    for i in (1, 9, 14):
        a = np.linspace(0, 2 * math.pi, 11, endpoint=False)
        M = geo.look(P[i], P[min(i + 1, 15)] - P[i - 1])
        r = np.linspace(.0085, .031, 16)[i] + .001
        k.add(geo.xf(geo.sweep('virole', np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a], 1), .0034, 5, up=(0, 0, 1), closed=True), M), fer, ['hips', 'spine'], it=0)
    ard = mats.iron('ardoise', (.050, .056, .062), rust=0, wear=.3, soot=.2, edge=.002)
    bois = mats.wood('bois', (.20, .12, .06), soot=.3, wear=.8, edge=.002)
    crai = mats.cloth('craie', (.62, .60, .55), weave=400, soot=.05, mud=0)
    M0 = S.pieces[0][1]
    k.add(geo.xf(geo.box('dalle', (0, 0, 0), (.066, .0035, .090), .001, 1), M0), ard, 'ardoise', it=0)
    for sx in (-1, 1):
        k.add(geo.xf(geo.box('cadre', (sx * .069, 0, 0), (.0075, .0065, .1025), .002, 1), M0), bois, 'ardoise', it=0)
        k.add(geo.xf(geo.box('cadre', (0, 0, sx * .096), (.0765, .0065, .0075), .002, 1), M0), bois, 'ardoise', it=0)
    for i, (z, a, b) in enumerate(((.062, -.045, .030), (.038, -.045, .046), (.014, -.045, .010), (-.010, -.045, .038))):
        k.add(geo.xf(geo.sweep('trait', [(x, -.0040, z + .0025 * math.sin(x * 240 + i)) for x in np.linspace(a, b, 12)], .0013, 4), M0), crai, 'ardoise', it=0)
    k.add(geo.xf(geo.sweep('craie', [(.060, -.010, .020 + q) for q in (-.026, 0, .026)], [.0045, .0048, .0045], 7), M0), crai, 'craie', it=0)
    finish(k, lambda arm: write_all(arm, S, clips(S, F)))


def clips(S, F):
    P = poser(S, F)
    H = S.H
    # Repos : pouce passé dans la ceinture à droite, main gauche sur la sangle de la corne.
    W = (A([-.180, -.075, .555 * H]), (.25, -.80, .10), (.45, .05, -.90))
    L = (A([.215, -.060, .475 * H]), (-.10, -1, .05), (-.05, -.10, -1))
    m = Moves(P, W, L, H, feet=((.005, -.030, 0), (-.010, .040, 0)), fyaw=(10, -20), crouch=.008, lean=1.5)
    out = {'Idle': act(m, 6.0, {'head': [(0, (0, 0, 0)), (1.6, (-3, 0, 20), True), (2.7, (-3, 0, 22), True), (3.8, (1, 0, -16), True), (4.9, (1, 0, -18), True)],
                                'chest': [(0, (0, 0, 0)), (1.8, (0, 0, 5)), (4.1, (0, 0, -5))]}, blinks=(.5, 1.35, 3.3, 5.2), look=2)}
    up = (A([.200, -.330, .690 * H]), (.35, -.35, .85), (-.35, -.90, -.10))
    pt = (A([.330, -.340, .760 * H]), (.20, -.10, 1.0), (.45, -.95, .10))
    out['Talk'] = act(m, 5.6, {
        's': [(0, L), (.45, at(up, (0, .03, -.03))), (.9, up), (1.5, at(up, (.02, -.03, .02))), (2.1, pt, True), (2.9, at(pt, (.01, -.01, .015)), True), (3.6, at(up, (-.03, .02, -.03))), (4.5, L), (5.1, L)],
        'head': [(0, (0, 0, 0)), (.5, (4, 3, -4)), (1.1, (-2, -3, 3)), (1.7, (5, 0, 0)), (2.3, (-3, 4, 16)), (2.9, (-1, 4, 14)), (3.5, (6, -2, -3)), (4.2, (0, 2, 3)), (5.0, (3, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.0, (2, 0, -4)), (2.3, (-1, 0, 8)), (3.0, (-1, 0, 7)), (3.8, (2, 0, -2)), (5.0, (0, 0, 0))]}, blinks=(.8, 2.0, 3.4, 4.9), jaw=speech(5.6, 3, 8), look=1.5)
    # Guet : la main en visière, un tour d'horizon, puis elle note sur l'ardoise.
    ar = (A([.115, -.300, .640 * H]), (.50, -.78, .38), (-.86, -.50, .08))
    vis = (A([-.120, -.165, .925 * H]), (.25, -.95, .10), (.93, .22, .16))
    ec = (A([-.070, -.330, .700 * H]), (.10, -.35, .93), (.72, -.62, -.30))
    w = [(0, ec), (.75, vis, True), (3.2, at(vis, (0, 0, .004)), True), (4.0, ec)]
    for i in range(9):
        w.append((4.2 + i * .22, at(ec, (.012 * (i % 5) + (.010 if i % 2 else 0), 0, -.012 * (i // 5) + (.007 if i % 2 else -.004)))))
    w += [(6.5, at(ec, (-.03, .02, -.01)), True), (7.2, at(ec, (-.02, .02, -.01)))]
    out['Work'] = act(m, 7.6, {'pris': [(0, (1,))], 'w': w, 's': [(0, ar), (.8, at(ar, (.02, .02, -.05))), (3.3, at(ar, (.02, .02, -.05))), (4.0, ar), (7.0, ar)],
        'head': [(0, (12, 0, -4)), (.8, (-5, 0, -8)), (1.5, (-5, 0, -28), True), (2.0, (-5, 0, -26), True), (2.8, (-5, 0, 24), True), (3.2, (-4, 0, 22)), (4.0, (20, 0, -4)), (6.3, (20, 0, -3)), (6.9, (2, 0, 6)), (7.3, (10, 0, 0))],
        'chest': [(0, (3, 0, 0)), (.8, (-2, 0, -5)), (1.6, (-2, 0, -10)), (2.9, (-2, 0, 10)), (4.0, (5, 0, 0)), (6.4, (5, 0, 0))]}, blinks=(.6, 2.3, 3.5, 6.6), look=.8, sway=.7)
    sa = (A([.300, -.215, .880 * H]), (-.10, -.25, .96), (-.15, .10, 1))
    sa = (sa[0], (-1, -.10, .05), (0, -.12, 1))
    out['Greet'] = act(m, 2.4, {'s': [(0, L), (.55, sa), (.80, at(sa, (.045, 0, -.010), (-1, -.10, -.25), (-.25, -.12, 1))), (1.05, at(sa, (-.020, 0, 0), (-1, -.10, .22), (.20, -.12, 1))), (1.30, at(sa, (.045, 0, -.010), (-1, -.10, -.25), (-.25, -.12, 1))), (1.55, sa), (2.25, L)],
        'head': [(0, (0, 0, 0)), (.55, (-4, -6, 0)), (1.0, (3, -6, 0)), (1.5, (-2, -4, 0)), (2.2, (0, 0, 0))], 'chest': [(0, (0, 0, 0)), (.7, (-3, -3, 0)), (1.5, (-2, -3, 0)), (2.2, (0, 0, 0))]}, blinks=(.3, 1.9), jaw=[(0, (0,)), (.6, (0,)), (.75, (8,)), (.95, (2,)), (1.1, (7,)), (1.3, (0,))], look=1)
    g = tend(H)
    out['Give'] = act(m, 2.6, {'s': [(0, L), (.35, at(L, (-.03, -.05, .10))), (.75, g), (1.0, at(g, (0, -.015, -.012))), (1.65, g), (2.4, L)],
        'chest': [(0, (0, 0, 0)), (.8, (7, 0, -8)), (1.6, (6, 0, -7)), (2.4, (0, 0, 0))], 'head': [(0, (0, 0, 0)), (.6, (9, 0, 2)), (1.1, (-3, 4, 4)), (1.5, (7, 3, 4)), (1.8, (0, 0, 2)), (2.4, (0, 0, 0))]}, blinks=(.5, 1.9), look=.8)
    # Elle bat des mains à hauteur de poitrine.
    ho = lambda d: ((A([-d, -.330, .775 * H]), (.25, -.35, .90), (.10, -.93, -.36)), (A([d, -.330, .775 * H]), (-.25, -.35, .90), (-.10, -.93, -.36)))
    o_, f_ = ho(.125), ho(.034)
    ks = {'w': [], 's': []}
    for i in range(5):
        t = i * .4
        for c, j in (('w', 0), ('s', 1)):
            ks[c] += [(t, o_[j]), (t + .19, f_[j]), (t + .25, f_[j])]
    out['Cheer'] = act(m, 2.0, {**ks, 'hip': [(t + d, (0, 0, z)) for t in (0, .8 + .2) for d, z in ((0, -.014), (.3, 0), (.7, -.014))],
        'chest': [(0, (-2, 0, -4)), (1.0, (-2, 0, 4))], 'head': [(0, (-5, 4, -5)), (1.0, (-5, -4, 5))]}, blinks=(.9,), jaw=[(0, (4,)), (.4, (12,)), (.9, (5,)), (1.4, (12,)), (1.8, (4,))], look=1)
    # Marche : allure vive et droite de guetteuse.
    out['Walk'] = m.gait(1.15, 1.00, .61, .060, bob=.013, sway=.010, twist=6, lean=3, arm=.036, roll=2.0, nod=1.1, pitch=(-17, 36), drop=.026, ease=.004)
    return out
