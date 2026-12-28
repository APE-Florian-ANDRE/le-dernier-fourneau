"""Thècle, l'allumeuse de postes : petite et large d'épaules, natte grise, bandeau vert, veste ocre matelassée, rouleau de corde en travers, bidon d'huile au poing."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import coords, push
from lib.talk import act, at, poser, speech

A = np.array


def bidon():
    """Bidon d'huile, repère du poing : l'anse suit Y, le corps pend vers +X. Rend la tôle et le laiton."""
    M = geo.M4(geo.R('Y', 90), (.0, 0, 0))   # l'axe de révolution +Z devient +X, la base en bas
    f = lambda o: geo.xf(o, M)
    corps = geo.outward(geo.lathe('bidon', [(.0005, .072), (.020, .072), (.021, .088), (.034, .098), (.062, .136), (.063, .145), (.060, .150), (.060, .230), (.063, .236), (.063, .254), (.058, .262), (.0005, .262)], 18, cap=(False, False)))
    a = np.linspace(-.12 * math.pi, 1.12 * math.pi, 15)
    anse = geo.sweep('anse', np.stack([0 * a, np.cos(a) * .056, .078 - np.sin(a) * .078], 1), .0042, 6, up=(1, 0, 0))
    bec = geo.sweep('bec', geo.smooth_path([(0, -.050, .205), (0, -.092, .170), (0, -.112, .118), (0, -.140, .096)], 10), np.linspace(.0125, .0055, 10), 8, up=(1, 0, 0))
    cercle = lambda z, r: geo.sweep('cercle', np.stack([np.cos(b) * r, np.sin(b) * r, z + 0 * b], 1), .0034, 5, up=(0, 0, 1), closed=True)
    b = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    return geo.join([f(corps), f(bec)], 'bidon'), geo.join([f(anse), f(cercle(.244, .063)), f(cercle(.140, .062)), f(geo.lathe('bouchon', [(.0005, .060), (.0165, .061), (.0175, .076), (.0005, .076)], 10, cap=(False, False)))], 'laiton')


def natte(F):
    """Natte unique, épaisse, qui descend dans le dos."""
    q = geo.smooth_path([(0, .098, .006), (0, .134, -.030), (0, .160, -.078), (.006, .172, -.140), (.012, .176, -.205), (.016, .172, -.255)], 30)
    out = []
    t = np.linspace(0, 1, len(q))
    for i in range(3):
        w = t * 2 * math.pi * 5.2 + i * 2 * math.pi / 3
        P = q + np.stack([np.sin(w) * .0135, np.sin(2 * w) * .0060, 0 * w], 1) * (1 - .30 * t)[:, None]
        out.append(geo.sweep('natte', P, .0120 * (1 - .32 * t), 6, up=(0, 1, 0)))
    out.append(face.lock([q[-1], q[-1] + A([.002, .004, -.024]), q[-1] + A([.004, .002, -.052])], .010, 6, .8, up=(0, 1, 0), pts=6))
    a = np.linspace(0, 2 * math.pi, 10, endpoint=False)
    lien = geo.sweep('lien', np.stack([np.cos(a) * .0125, np.sin(a) * .0125, 0 * a], 1) + q[-2], .0045, 5, up=(0, 0, 1), closed=True)
    return geo.join(out, 'natte'), lien


def tires(F):
    """Mèches tirées en arrière, du front et des tempes jusqu'à la nuque, et trois mèches échappées."""
    W, rg, T = F.o['width'], np.random.default_rng(7), []
    c, R = A([0, .014, .034]), A([.0745 * W, .0925, .086]) + .0065
    fin = A([0, .96, -.18])
    for i in range(19):
        a = (i - 9) / 9
        d = A([math.sin(a * 1.62) * .97, -math.cos(a * 1.62) * .86, .52 - .62 * abs(a) ** 2.2])
        pt = []
        for t in np.linspace(0, 1, 8):
            v = d * (1 - t) + fin * t + A([.10 * np.sign(a) * (abs(a) > .05), 0, .85 * (1 - abs(a)) ** .8]) * math.sin(t * math.pi)
            pt.append(c + v / np.linalg.norm(v) * (R + .0015 * rg.random()))
        T.append(face.lock(pt, .0175, 5, .30, up=(a, .3, 1), pts=8))
    for sx, y, L in ((-1, -.052, .075), (1, -.050, .090), (1, -.030, .060)):
        T.append(face.lock([(sx * .066 * W, y, .050), (sx * .079 * W, y - .006, .020), (sx * .077 * W, y - .004, .045 - L), (sx * .071 * W, y - .010, .030 - L)], .0040, 4, .6, up=(sx, 0, 0), pts=7))
    return geo.join(T, 'meches')


def bandeau(F):
    """Bandeau de laine noué sur la nuque, qui dégage le front."""
    W = F.o['width']
    u = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    z = np.interp(np.cos(u), [-1, 0, 1], [-.004, .040, .074])
    k = np.sqrt(np.clip(1 - ((z - .034) / .105) ** 2, .1, 1))
    rv = geo.sweep('bandeau', np.stack([np.sin(u) * (.0745 * W + .014) * k, .014 - np.cos(u) * (.0925 + .011) * k, z], 1), .0115, 8, (1.45, .42), up=(0, 0, 1), closed=True)
    push(rv, lambda P, N: (.0010 * np.sin(P[:, 2] * 700)).astype(np.float32))
    nd = [geo.sweep('noeud', geo.smooth_path([(0, .112, .004), (s * .018, .124, -.004), (s * .034, .120, -.034)], 7), [.006, .009, .010, .010, .010, .009, .004], 6, (.45, 1.3), up=(0, 1, 0)) for s in (-1, 1)]
    return geo.join([rv] + nd, 'bandeau')


def skel():
    S = rig.human(H=1.58, shoulder=.86, hunch=.08, girth=.94, stance=1.05)
    return S, face.Face(S, width=1.0, jaw=.74, chin=.79, nose=.84, nosew=.90, brow=.36, cheek=1.24, lips=1.30, eye=1.10, open=.88, age=.38, hollow=.20, tilt=.12, browh=.9)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_thecle', 1024, S, 12800)
    peau = mats2.skin('peau', (.40, .215, .145), age=.28, dirt=.0, red=.42, stubble_col=(.085, .060, .042))
    oeil = mats2.eye('oeil', (.085, .110, .045))
    chev = mats2.hair('cheveux', (.095, .058, .036), grey=.22, freq=1300)
    vert = mats.cloth('bandeau', (.045, .085, .062), weave=150, soot=.2, mud=.05)
    vest = mats.cloth('veste', (.255, .140, .034), weave=330, soot=.5, mud=.4, var=.6)
    dou = mats2.hair('doublure', (.215, .185, .140), freq=520)
    toile = mats.cloth('culotte', (.052, .058, .068), weave=150, soot=.4, mud=.7)
    cuir = mats.leather('cuir', (.070, .040, .024), wear=.85, soot=.4, mud=.8, edge=.004)
    corde = mats2.rope('corde', (.27, .20, .115), turns=80, soot=.35)
    tole = mats.iron('tole', (.17, .165, .155), rust=.35, soot=.4, edge=.002)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.4, edge=.002)

    k.add(F.skin(4600), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, chev, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(F.brows(L=.0090, n=36, r=.0008), chev, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .0095, .064, -.080, 700, .0030, side=.002), F.M), chev, 'head')
    k.add(geo.xf(tires(F), F.M), chev, 'head', keep=True, it=0)
    na, li = natte(F)
    k.add(geo.xf(na, F.M), chev, ['head', 'neck', 'chest'], soft=.7, it=4); k.add(geo.xf(li, F.M), vert, ['head', 'neck', 'chest'], soft=.7, it=4)
    k.add(geo.xf(bandeau(F), F.M), vert, 'head')
    k.add(face.hand(S, 'l', 1.0, tri=740), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0125, 1.0, tri=800)), peau, 'hand_r')

    # veste courte matelassée : bourrelets horizontaux, ouverte en bas
    sh = body.shirt(S, 1.0, .018, to=1.04, tri=2000, amp=.006, seed=31, neck=False)
    push(sh, lambda P, N: (.0050 * np.abs(np.sin(P[:, 2] * math.pi / .050)) * np.clip(1 - np.abs(P[:, 0]) / .19, 0, 1) ** .5).astype(np.float32))
    k.add(sh, vest, rig.UPPER, soft=.2, it=4)
    zb = J['hips'][2] + .045 * H
    zj = .425 * H
    k.add(body.skirt(S, zb + .025, zj, .140, .205, (.030, .970), 40, 6, .009, .008, 7, .008, 5, sq=(1, .90), freq=5, flare=.5), vest, body.skirt_bind(S, zb, .9), it=4)
    u = np.linspace(.034, .966, 40) * 2 * math.pi
    r = .207 + .006 * np.sin(u * 7 + 4)
    ou = geo.sweep('ourlet', np.stack([J['hips'][0] + np.sin(u) * r, J['hips'][1] - np.cos(u) * r * .90, zj + .008 + .004 * np.sin(u * 5)], 1), .012, 6, (1.0, .8), up=(0, 0, 1))
    k.add(ou, dou, body.skirt_bind(S, zb, .9), it=2, soft=.3)
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        cu = geo.sweep('poignet', np.stack([np.cos(a) * .036, np.sin(a) * .036, 0 * a], 1), .0125, 8, (2.2, 1.0), up=(0, 0, 1), closed=True)
        k.add(geo.xf(cu, geo.look(e + (w - e) * .885, w - e, (0, 1, 0))), dou, 'forearm_' + n, it=0)
    t = body.bvh(sh)
    q = [body.onto(t, (.012, -1, z), (0, 1, 0), .003) for z in np.linspace(zb + .03, J['chest'][2] + .080 * H, 11)]
    q = [h for h in q if h]
    k.add(geo.strap('patte', [h[0] for h in q], .040, .006, [h[1] for h in q]), cuir, ['hips', 'spine', 'chest'], it=2)
    k.add([geo.rivet(h[0] + h[1] * .006, h[1], .0095) for h in q[2::2]], lait, ['hips', 'spine', 'chest'], it=0)
    # col droit doublé
    b = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    c = J['neck'] * .82 + J['head'] * .18
    bk, fr = np.clip(-np.cos(b), 0, 1), np.clip(np.cos(b), 0, 1)
    co = geo.sweep('col', np.stack([np.sin(b) * .088, -np.cos(b) * .084 - .010 * fr, .012 + .024 * bk - .040 * fr ** 2], 1) + c, .028 + .006 * bk, 10, (1.40, .72), up=(0, 0, 1), closed=True)
    body.folds(co, .003, 24, (1, 1, 2), 5)
    k.add(co, dou, ['neck', 'chest', 'head'], soft=.7, it=6)
    c2 = J['neck'] * .45 + J['head'] * .55
    fo = geo.sweep('foulard', np.stack([np.sin(b) * .058, -np.cos(b) * .062, .008 * np.sin(b * 2 + 1) - .012 * np.cos(b)], 1) + c2, .024, 9, (1.35, .75), up=(0, 0, 1), closed=True)
    body.folds(fo, .003, 26, (1, 1, 3), 2)
    k.add(fo, vert, ['neck', 'head', 'chest'], soft=.8, it=6)
    # ceinture, sacoche de mèches, corde en travers
    g = gear.belt(S, sh, zb + .010, .046, .007, off=.012)
    k.add(g[0], cuir, 'hips'); k.add(g[1:], lait, 'hips')
    pc, pr = gear.pouch(A([.150, -.060, zb - .050]), (1, -.5, 0), .085, .095, .050)
    k.add(pc, cuir, 'hips'); k.add(pr, lait, 'hips')
    k.add(gear.rope_coil(sh, J['chest'] * .55 + J['spine'] * .45, (-.90, 0, .43), 3, .0095, gap=.0185, n=34, off=.015), corde, ['chest', 'spine', 'hips'], soft=.5, it=6)
    # jambes
    k.add(body.trousers(S, .92, .011, tri=950, amp=.006, seed=33, to=.72), toile, rig.LOWER)
    bt, so = body.boots(S, 1.05, top=.220, tri=640)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    M = S.b['weapon_r'].M
    ta, la = bidon()
    k.add(geo.xf(ta, M), tole, 'weapon_r', it=0); k.add(geo.xf(la, M), lait, 'weapon_r', it=0)
    finish(k, lambda arm: write_all(arm, S, clips(S, F)), quality=62)


def clips(S, F):
    P = poser(S, F)
    H = S.H
    # Repos : le bidon pend au poing droit, la gauche compte sur ses doigts contre la ceinture.
    W = (A([-.255, -.050, .445 * H]), (-.10, -.98, .0), (-.10, .0, -.99))
    L = (A([.150, -.190, .600 * H]), (-.62, -.70, .32), (-.55, .10, -.83))
    m = Moves(P, W, L, H, feet=((.0, -.030, 0), (-.006, .030, 0)), fyaw=(10, -14), crouch=.008, lean=1)
    out = {'Idle': act(m, 5.6, {'head': [(0, (0, 0, 0)), (1.0, (7, 0, 6)), (2.0, (-5, 0, -20), True), (3.0, (-5, 0, -22), True), (4.0, (5, 0, 4)), (4.8, (2, 0, 2))],
                                'chest': [(0, (0, 0, 0)), (2.2, (0, 0, -6)), (3.1, (0, 0, -6)), (4.2, (0, 0, 0))],
                                's': [(0, L), (.7, at(L, (0, -.012, .018))), (1.1, L), (1.5, at(L, (0, -.012, .018))), (1.9, L), (4.3, at(L, (0, -.010, .015))), (4.8, L)]}, blinks=(.5, 1.9, 3.3, 4.9), sway=.8, look=2)}
    o1 = (A([.225, -.300, .640 * H]), (.45, -.70, .55), (-.25, -.70, -.66))
    o2 = (A([.150, -.320, .700 * H]), (.10, -.62, .78), (-.55, -.55, -.62))
    lo = (A([.330, -.260, .760 * H]), (.45, -.45, .77), (.35, -.85, -.30))
    tap = lambda t0, q: [(t0, q), (t0 + .16, at(q, (0, -.02, -.035))), (t0 + .34, q)]
    out['Talk'] = act(m, 5.4, {
        's': [(0, L), (.5, o1)] + tap(.8, o2) + tap(1.35, at(o2, (.02, 0, .01))) + tap(1.9, at(o2, (.04, 0, .02))) + [(2.7, lo, True), (3.3, at(lo, (.01, -.01, .01)), True), (3.9, o1), (4.7, L)],
        'w': [(0, W), (1.2, at(W, (0, -.02, .015))), (2.6, W), (3.8, at(W, (0, -.03, .02))), (4.8, W)],
        'head': [(0, (0, 0, 0)), (.6, (4, 0, 4)), (.95, (7, 0, 6)), (1.5, (4, 0, 7)), (2.05, (7, 0, 8)), (2.8, (-6, 0, 12)), (3.3, (-6, 0, 11)), (4.0, (4, 3, -3)), (4.8, (1, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.0, (2, 0, -3)), (2.8, (-2, 0, 6)), (4.0, (3, 0, 0)), (4.9, (0, 0, 0))]}, blinks=(.4, 2.4, 3.6, 4.9), jaw=speech(5.4, 12, 9), sway=.7, look=1.5)
    # Elle lève la main ouverte, brève, puis revient à ses comptes.
    sa = (A([.265, -.215, .880 * H]), (.10, -.12, .98), (-.15, -.98, -.10))
    out['Greet'] = act(m, 2.2, {'s': [(0, L), (.50, sa, True), (.75, at(sa, (.02, 0, .01), (.28, -.12, .95), (-.15, -.98, -.08))), (1.0, sa), (1.2, sa, True), (2.0, L)],
        'head': [(0, (0, 0, 0)), (.5, (-5, 0, 0)), (.95, (6, 0, 0)), (1.4, (-1, 0, 0)), (2.0, (0, 0, 0))]}, blinks=(.3, 1.6), jaw=[(0, (0,)), (.6, (0,)), (.75, (9,)), (.95, (2,)), (1.2, (0,))], look=.8)
    # Marche : pas courts et réguliers, comptés, le bidon bien d'aplomb.
    out['Walk'] = m.gait(1.0, .94, .62, .050, bob=.011, sway=.011, twist=6, lean=3, arm=.040, roll=2.0, nod=1.2, pitch=(-14, 33), drop=.026, ease=.004, Sl=(A([.225, -.050, .455 * H]), (-.12, -.98, .02), (-.08, -.12, -.99)))
    return out
