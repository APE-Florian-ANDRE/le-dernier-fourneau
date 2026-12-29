"""Odile, la boulangère : ronde et solide, fichu de lin, corsage lacé, grand tablier enfariné, panier de miches au bras."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import push
from lib.talk import act, at, poser, speech, tend

A = np.array


def panier():
    """Panier d'osier, repère du poing : l'anse suit Y, la vannerie pend vers +X. Rend l'osier, le linge et les miches."""
    M = geo.M4(geo.R('Y', -90))
    a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
    ov = lambda r, z, w=0., n=14: np.stack([np.cos(a) * r * .74 * (1 + w * np.cos(a * n)), np.sin(a) * r * (1 + w * np.cos(a * n)), z + 0 * a], 1)
    osier = [geo.sweep('brin', ov(.118 + .038 * math.sin(i / 8 * 1.45), -.360 + i * .0165, .030 * (-1) ** i), .0098, 5, up=(0, 0, 1), closed=True) for i in range(9)]
    osier.append(geo.sweep('bord', ov(.160, -.214), .0125, 7, up=(0, 0, 1), closed=True))
    osier.append(geo.lathe('fond', [(.0005, -.366), (.108, -.366), (.108, -.352), (.0005, -.352)], 20, cap=(False, False)))
    osier[-1].data.transform(__import__('mathutils').Matrix.Diagonal((.76, 1.04, 1, 1)))
    t = np.linspace(0, math.pi, 18)
    for s in (-.005, .005):
        osier.append(geo.sweep('anse', np.stack([s + 0 * t + .003 * np.sin(t * 9 + s * 300), np.cos(t) * .150, -.215 + np.sin(t) * .215], 1), .0072, 6, up=(1, 0, 0)))
    # linge rabattu sur le bord, d'un seul côté
    u, v = np.meshgrid(np.linspace(-1.15, 1.15, 17), np.linspace(0, 1, 7))
    r = .150 + .024 * np.sin(v * math.pi * .55)
    z = -.198 - .085 * v ** 1.4 + .012 * np.sin(u * 6) * v
    li = geo.outward(geo.grid('linge', np.stack([-np.cos(u) * r * .78 - .004, np.sin(u) * r * 1.02, z], -1), thick=.004))
    pains = []
    for x, y, zz, L, k in ((.012, -.070, -.196, .062, 0), (-.026, .052, -.200, .060, 1), (.040, .040, -.182, .052, 2)):
        q = np.linspace(-1, 1, 9)
        P = np.stack([x + .008 * k + 0 * q, y + q * L, zz + .012 * (1 - q ** 2)], 1)
        o = geo.sweep('miche', P, .044 * np.sqrt(np.clip(1 - (q * .97) ** 2, .02, 1)), 12, (1.0, .82), up=(0, 0, 1))
        push(o, lambda Q, N: (.0030 * body.NZ(Q, 36, 3) - .0050 * np.clip(np.sin(Q[:, 1] * 150), .72, 1) * np.clip(N[:, 2], 0, 1)).astype(np.float32))
        pains.append(o)
    f = lambda o: geo.xf(o, M)
    return geo.join([f(o) for o in osier], 'osier'), f(li), geo.join([f(o) for o in pains], 'miches')


def skel():
    S = rig.human(H=1.62, shoulder=.77, hunch=.10, girth=1.04, stance=1.08)
    return S, face.Face(S, width=1.06, jaw=.70, chin=.74, nose=.84, nosew=1.0, brow=.22, cheek=1.34, lips=1.45, mouth=.94, eye=1.16, open=.84, age=.62, hollow=.0, tilt=.10, browh=.95)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_odile', 1024, S, 13200)
    peau = mats2.skin('peau', (.47, .275, .200), age=.55, dirt=.0, red=.85, stubble_col=(.12, .08, .05))
    oeil = mats2.eye('oeil', (.095, .070, .035))
    chev = mats2.hair('cheveux', (.190, .120, .066), grey=.55, freq=1200)
    fich = mats.cloth('fichu', (.340, .310, .255), weave=170, soot=.10, mud=.0)
    cors = mats.cloth('corsage', (.060, .095, .110), weave=150, soot=.2, mud=.05, var=.6)
    lin = mats.cloth('chemise', (.330, .295, .235), weave=170, soot=.12, mud=.0)
    jupe = mats.cloth('jupe', (.120, .062, .040), weave=130, soot=.3, mud=.55, var=.6)
    chal = mats.cloth('chale', (.230, .120, .030), weave=120, soot=.2, mud=.0, var=.6)
    tabl = mats.cloth('tablier', (.400, .375, .325), weave=150, soot=.10, mud=.12, var=.5)
    cuir = mats.leather('cuir', (.055, .034, .022), wear=.8, soot=.3, mud=.8, edge=.004)
    osi = mats2.rope('osier', (.240, .150, .070), turns=60, soot=.2)
    croute = mats.leather('croute', (.330, .165, .060), wear=.35, soot=.12, mud=.0, edge=.003)

    k.add(F.skin(4800), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, chev, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(F.brows(L=.0070, n=30, r=.0005), chev, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .0125, .052, -.085, 900, .0032, side=-.004), F.M), chev, 'head')
    rg, T = np.random.default_rng(15), []
    for sx in (-1, 1):   # mèches échappées du fichu
        for i in range(6):
            q = i / 5
            T.append(face.lock(F.lay([(sx * (.030 + .028 * q), -.068 + .026 * q, .066), (sx * .066, -.044 + .020 * q, .022), (sx * .071, -.036 + .020 * q, -.012 - .018 * rg.random())], .003), .0062, 4, .55, up=(sx, -.5, 0), pts=7))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), chev, 'head', keep=True, it=0)
    for o in poil.kerchief(F, 1300, .088):
        k.add(geo.xf(o, F.M), fich, 'head')
    k.add(face.hand(S, 'l', 1.04, tri=760), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0145, 1.04, tri=820)), peau, 'hand_r')

    # chemise à manches longues, corsage par-dessus
    sh = body.shirt(S, 1.0, .012, belly=.030, to=1.0, tri=1700, amp=.005, seed=41, extra=lambda so: [so.ell(J['chest'] * .62 + J['neck'] * .38 + A([sx * .066, -.096, -.030]), (.070, .060, .068), .05) for sx in (-1, 1)])
    k.add(sh, lin, rig.UPPER, soft=.2, it=4)
    zb = J['hips'][2] + .045 * H
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        cu = geo.sweep('poignet', np.stack([np.cos(a) * .035, np.sin(a) * .035, 0 * a], 1), .0085, 7, (2.0, 1.0), up=(0, 0, 1), closed=True)
        k.add(geo.xf(cu, geo.look(e + (w - e) * .90, w - e, (0, 1, 0))), lin, 'forearm_' + n, it=0)
    co = body.shirt(S, 1.0, .030, belly=.046, to=0, sleeves='', neck=False, tri=1500, amp=.0025, seed=42, hem=zb - .01,
                    extra=lambda so: [so.ell(J['chest'] * .62 + J['neck'] * .38 + A([sx * .066, -.096, -.034]), (.086, .078, .076), .05) for sx in (-1, 1)])
    k.add(co, cors, rig.TORSO + ['clavicle_l', 'clavicle_r'], soft=.2, it=4)
    # châle croisé
    c = J['neck'] * .86 + J['head'] * .14
    b = np.linspace(0, 2 * math.pi, 32, endpoint=False)
    bk, fr = np.clip(-np.cos(b), 0, 1), np.clip(np.cos(b), 0, 1)
    ch = geo.sweep('chale', np.stack([np.sin(b) * .108, -np.cos(b) * .098 - .034 * fr, .014 + .026 * bk - .050 * fr ** 2], 1) + c, .036 + .006 * bk, 11, (1.45, .80), up=(0, 0, 1), closed=True)
    body.folds(ch, .005, 24, (1, 1, 2), 6)
    k.add(ch, chal, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    # jupe ample et tablier
    k.add(body.skirt(S, zb + .02, .095 * H, .172, .275, (0, 1), 52, 11, .007, .015, 10, .012, 14, sq=(1, .92), freq=7), jupe, body.skirt_bind(S, zb, .85), it=5)
    bi = gear.bib(S, co, zb - .01, J['chest'][2] + .040 * H, .150, .092, .007, .005, 11, 10)
    k.add(bi, tabl, ['hips', 'spine', 'chest'], den=1.1)
    pan = body.skirt(S, zb + .03, .185 * H, .200, .312, (-.225, .225), 28, 9, .005, .007, 6, .0, 8, sq=(1, .93), freq=6)
    k.add(pan, tabl, body.skirt_bind(S, zb, .85), it=5)
    g = gear.belt(S, pan, zb + .016, .034, .006, buckle=False, inside=False)
    k.add(g if isinstance(g, list) else [g], tabl, 'hips')
    bt, so = body.boots(S, 1.0, top=.15, tri=460)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    M = S.b['weapon_r'].M
    os_, li, pa = panier()
    k.add(geo.xf(os_, M), osi, 'weapon_r', it=0); k.add(geo.xf(li, M), lin, 'weapon_r', it=0); k.add(geo.xf(pa, M), croute, 'weapon_r', it=0)
    finish(k, lambda arm: write_all(arm, S, clips(S, F)), quality=62)


def clips(S, F):
    P = poser(S, F)
    H = S.H
    # Repos : le panier pend au bras droit, la main gauche au creux du tablier.
    W = (A([-.345, -.075, .470 * H]), (-.06, -.99, .0), (-.06, .0, -.998))
    L = (A([.165, -.205, .590 * H]), (-.72, -.62, .22), (-.42, .10, -.90))
    m = Moves(P, W, L, H, feet=((.010, -.026, 0), (-.010, .030, 0)), fyaw=(13, -16), crouch=.006, lean=1)
    pan = (A([-.255, -.270, .560 * H]), (-.70, -.66, -.25), (-.45, .20, -.87))
    out = {'Idle': act(m, 6.2, {'head': [(0, (0, 0, 0)), (1.4, (4, 0, 14), True), (2.6, (4, 0, 15), True), (3.8, (8, 3, -8)), (5.0, (0, 0, -4))],
                                's': [(0, L), (3.0, L, True), (3.4, at(L, (.012, -.012, -.050))), (3.8, L), (4.2, at(L, (.012, -.012, -.050))), (4.7, L)]}, blinks=(.7, 2.2, 3.9, 5.3), look=2)}
    o1 = (A([.235, -.320, .640 * H]), (.72, -.60, .35), (-.10, -.75, .65))
    o2 = (A([.165, -.330, .720 * H]), (.25, -.55, .80), (-.55, -.70, -.35))
    co = (A([.075, -.225, .735 * H]), (-.80, -.25, .54), (-.50, .55, -.60))
    out['Talk'] = act(m, 5.8, {
        's': [(0, L), (.5, o1), (.95, at(o1, (.02, -.02, .03))), (1.5, o2), (1.9, at(o2, (0, -.03, -.05))), (2.3, o2), (3.0, co, True), (3.9, co, True), (4.5, o1), (5.2, L)],
        'w': [(0, W), (1.4, at(W, (0, -.02, .02))), (2.8, W), (4.4, at(W, (0, -.03, .02))), (5.2, W)],
        'head': [(0, (0, 0, 0)), (.6, (5, 4, -4)), (1.4, (-4, -3, 5)), (2.0, (7, 0, 2)), (3.0, (3, 7, -3)), (3.8, (5, 7, -3)), (4.6, (-3, -3, 4)), (5.3, (2, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.4, (2, 0, 4)), (3.1, (3, 0, -2)), (4.6, (-1, 0, 4)), (5.3, (0, 0, 0))]}, blinks=(.8, 2.2, 3.3, 4.8), jaw=speech(5.8, 17, 10), look=1.5)
    # Ouvrage : elle retourne ses miches, rabat le linge, s'essuie la main au tablier.
    pp = (A([-.230, -.265, .600 * H]), (-.10, -.98, .15), (.02, .0, -1))
    ta = lambda d: at(pan, d)
    out['Work'] = act(m, 6.0, {'w': [(0, pp), (3.6, pp), (4.4, at(pp, (-.03, .03, -.02))), (5.4, pp)],
        's': [(0, ta((.02, 0, .05))), (.5, ta((0, 0, .0)), True), (.95, ta((.03, -.03, .015))), (1.4, ta((-.01, .02, .0)), True), (1.9, ta((.02, -.04, .035))), (2.4, ta((.01, .03, .005)), True), (3.2, ta((.05, -.01, .04))), (3.9, at(L, (0, -.01, -.02))), (4.2, at(L, (.02, -.01, -.08))), (4.5, at(L, (0, -.01, -.02))), (4.8, at(L, (.02, -.01, -.08))), (5.4, ta((.05, 0, .07)))],
        'chest': [(0, (9, 0, 8)), (3.0, (9, 0, 8)), (4.0, (2, 0, 0)), (4.8, (2, 0, 0)), (5.6, (8, 0, 7))],
        'head': [(0, (16, 0, 14)), (3.0, (17, 0, 15)), (3.9, (-2, 0, -10)), (4.8, (-2, 0, -12)), (5.5, (14, 0, 12))]}, blinks=(1.1, 3.4, 4.6), look=.6, sway=.6)
    sa = (A([.270, -.225, .865 * H]), (.10, -.12, .98), (-.15, -.98, -.10))
    out['Greet'] = act(m, 2.4, {'s': [(0, L), (.50, sa, True), (.72, at(sa, (.025, 0, .01), (.32, -.12, .94), (-.15, -.98, -.08))), (.94, at(sa, (-.01, 0, .01), (-.12, -.12, .98), (-.15, -.98, -.08))), (1.16, at(sa, (.025, 0, .01), (.32, -.12, .94), (-.15, -.98, -.08))), (1.4, sa), (2.2, L)],
        'head': [(0, (0, 0, 0)), (.5, (-5, 3, 0)), (1.0, (6, 4, 0)), (1.6, (-1, 0, 0)), (2.2, (0, 0, 0))]}, blinks=(.35, 1.8), jaw=[(0, (0,)), (.5, (0,)), (.65, (9,)), (.85, (3,)), (1.05, (8,)), (1.3, (0,))], look=.8)
    # Marche : petits pas vifs, le panier tenu loin des jupes.
    out['Walk'] = m.gait(.95, .96, .63, .046, bob=.012, sway=.018, twist=6, lean=2, arm=.018, roll=2.8, nod=1.2, pitch=(-13, 31), drop=.026, ease=.004, W=at(W, (-.020, 0, .010)), Sl=(A([.255, -.060, .455 * H]), (-.12, -.98, .02), (-.08, -.12, -.99)))
    return out
