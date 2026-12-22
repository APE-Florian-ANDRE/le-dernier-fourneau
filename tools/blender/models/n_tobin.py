"""Tobin, l'enfant : tignasse en bataille, gilet de cuir trop grand, manches retroussées, épée de bois à la ceinture."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.talk import act, at, speech
from models.n_lise import scarf

A = np.array


def build():
    S = rig.human(H=1.27, shoulder=.80, girth=.80, stance=1.0, neck=.95, headk=1.27)
    J, H = S.j, S.H
    F = face.Face(S, width=1.0, jaw=.70, chin=.72, hollow=-.5, nose=.62, nosew=.82, bridge=.80, brow=.30, cheek=1.30, lips=.90, mouth=.86, eye=1.16, open=.95, browz=-.001, browh=.75, child=1.0)
    k = Kit('n_tobin', 1024, S, 16500)
    peau = mats2.skin('peau', (.50, .305, .220), age=.0, dirt=.25, red=.65, stubble_col=(.120, .065, .030))
    oeil = mats2.eye('oeil', (.120, .070, .030))
    chev = mats2.hair('cheveux', (.190, .105, .045), freq=1000)
    lin = mats.cloth('chemise', (.215, .185, .135), weave=190, soot=.3, mud=.3)
    gil = mats.leather('gilet', (.095, .052, .028), wear=.9, soot=.3, mud=.3, edge=.004)
    toile = mats.cloth('culotte', (.070, .078, .072), weave=170, soot=.3, mud=.9, var=.7)
    pie = mats.cloth('piece', (.165, .085, .040), weave=150, soot=.3, mud=.8)
    vert = mats.cloth('echarpe', (.070, .095, .045), weave=150, soot=.2, mud=.1)
    bas = mats2.linen('bandes', (.24, .20, .145), soot=.4, blood=0, mud=.8, band=.024)
    cuir = mats.leather('cuir', (.060, .036, .023), wear=.8, soot=.3, mud=1.0, edge=.003)
    bois = mats.wood('bois', (.230, .145, .075), soot=.25, wear=.8, edge=.002)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.4, edge=.002)

    k.add(F.skin(5600), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, chev, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(F.brows(L=.0085, n=34, r=.0007), chev, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .007, .070, -.070, 520, .003, side=.012), F.M), chev, 'head')
    k.add(geo.xf(poil.tousled(F, 96, .056, .0105, 2, z0=.004, out=.62), F.M), chev, 'head', it=0, keep=True)
    for n in 'lr':
        k.add(face.hand(S, n, .95, tri=700, vox=.0026), peau, 'hand_' + n)
        k.add(gear.bracer(S, n, .66, .96, .032, .005, .004, 5, 16), lin, 'forearm_' + n)
    sh = body.shirt(S, .98, .013, to=.88, tri=2000, amp=.006, seed=12, vox=.007, hem=J['hips'][2] + .01)
    k.add(sh, lin, rig.UPPER, soft=.2, it=4)
    # gilet ouvert, trop grand
    gl = body.shirt(S, 1.04, .022, to=.0, tri=1700, amp=.006, seed=13, vox=.007, sleeves='', neck=False, hem=J['hips'][2] - .02, extra=lambda so: (
        [so.cone(J['sh_' + n] * .70 + J['el_' + n] * .30 + A([0, 0, -.02]), J['el_' + n] * 1.4 - J['sh_' + n] * .4, .070, .075, .006, op='sub') for n in 'lr'],
        so.cone(J['neck'] + A([0, -.02, -.01]), J['neck'] + A([0, -.03, .16]), .060, .075, .006, op='sub'),
        so.cone(J['neck'] + A([0, -.10, -.02]), A([0, -.16, .50 * H]), .030, .040, .004, op='sub'),
        torso_out(so, S)))
    k.add(gl, gil, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, .98, .013, tri=1400, amp=.008, seed=14, to=.42, vox=.007), toile, rig.LOWER)
    tr = body.trousers(S, .82, .008, tri=700, amp=.003, seed=15, to=.95, vox=.007)
    k.add(tr, bas, rig.LOWER)
    bt, so = body.boots(S, 1.08, top=.135, tri=560, vox=.006)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    zb = J['hips'][2] + .035 * H
    b = gear.belt(S, sh, zb, .030, .005, off=.020)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], lait, 'hips')
    es, c = scarf(S, 2, .025, seed=2)
    for o in es:
        k.add(o, vert, ['neck', 'chest', 'head'], soft=.8, it=8)
    # épée de bois : deux lattes ficelées
    M = geo.M4(geo.R('X', 28) @ geo.R('Y', 6), (.150, -.030, zb + .02))
    for o in (geo.plate('latte', [(-.014, .16), (.014, .16), (.016, -.30), (0, -.345), (-.016, -.30)], .010, .002, 1), geo.box('garde', (0, -.008, .055), (.052, .006, .010), .002, 1, rot=geo.R('Y', 5))):
        k.add(geo.xf(o, M), bois, 'hips')
    k.add(geo.xf(geo.box('ficelle', (0, -.004, .055), (.018, .012, .014), .004, 1), M), bas, 'hips')
    # pièce cousue au genou
    t = body.bvh(sh)
    pc, pr = gear.pouch(A([-.120, -.070, zb - .045]), (-1, -.7, 0), .055, .062, .032)
    k.add(pc, pie, 'hips'); k.add(pr, lait, 'hips')
    finish(k, lambda arm: write_all(arm, S, clips(S, F)))


def torso_out(so, S):
    """Évide le gilet : ne garde qu'une coque autour du buste."""
    inner = np.array(so.d)
    so.d = np.maximum(so.d, -(inner + .009))


def clips(S, F):
    P = Human(S)
    P.extra = F.extra()
    H = S.H
    # Repos : se balance, mains devant lui qui jouent avec l'écharpe.
    W = (A([-.070, -.165, .600 * H]), (.35, -.55, .75), (.80, -.45, -.10))
    L = (A([.075, -.170, .590 * H]), (-.35, -.55, .75), (-.80, -.45, -.10))
    m = Moves(P, W, L, H, feet=((.0, -.020, 0), (-.005, .020, 0)), fyaw=(8, -10), crouch=.008, lean=1)
    out = {'Idle': act(m, 4.8, {'head': [(0, (0, 0, 0)), (1.0, (-4, 6, 22), True), (1.8, (-4, 6, 24), True), (2.6, (6, 0, -6)), (3.3, (4, -6, -22), True), (4.0, (4, -6, -20), True)],
                                'hipr': [(0, (0, 0, 0)), (1.2, (0, 2, 7)), (3.4, (0, -2, -7))],
                                'w': [(0, W), (1.0, at(W, (.0, 0, .015))), (2.2, at(W, (.012, -.01, -.02))), (3.4, at(W, (-.01, 0, .010)))],
                                's': [(0, L), (1.2, at(L, (.0, -.01, -.015))), (2.5, at(L, (-.01, 0, .02))), (3.6, at(L, (.01, 0, -.01)))]}, blinks=(.6, 2.2, 3.0), sway=1.5, breath=1.3, look=2)}
    r1 = (A([-.260, -.240, .640 * H]), (-.55, -.25, .80), (-.30, -.95, .10))
    l1 = (A([.260, -.240, .640 * H]), (.55, -.25, .80), (.30, -.95, .10))
    r2 = (A([-.300, -.120, .900 * H]), (.10, -.30, .95), (-.35, -.35, .87))
    l2 = (A([.300, -.120, .900 * H]), (-.10, -.30, .95), (.35, -.35, .87))
    out['Talk'] = act(m, 4.6, {
        'w': [(0, W), (.4, r1), (.8, at(r1, (-.03, -.03, .04))), (1.3, r2, True), (1.75, at(r2, (-.02, 0, .03)), True), (2.3, r1), (2.8, W), (3.4, at(r1, (.05, -.05, .02))), (4.0, W)],
        's': [(0, L), (.45, l1), (.85, at(l1, (.03, -.03, .04))), (1.35, l2, True), (1.8, at(l2, (.02, 0, .03)), True), (2.35, l1), (2.9, L), (4.2, L)],
        'hip': [(0, (0, 0, 0)), (1.1, (0, 0, -.018)), (1.4, (0, 0, .008), True), (1.8, (0, 0, .006), True), (2.3, (0, 0, -.012)), (3.0, (0, 0, 0))],
        'chest': [(0, (0, 0, 0)), (.9, (5, 0, 0)), (1.5, (-8, 0, 0)), (2.4, (4, 0, 5)), (3.4, (2, 0, -6))],
        'head': [(0, (0, 0, 0)), (.5, (-4, 5, 5)), (1.0, (4, 0, 0)), (1.5, (-10, 0, 0)), (2.2, (2, 6, -6)), (2.9, (-4, -7, 4)), (3.6, (5, 0, 0))]}, blinks=(.9, 2.1, 3.5), jaw=speech(4.6, 7, 12), sway=1.3, look=2)
    return out
