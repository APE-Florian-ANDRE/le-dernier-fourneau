"""Maud, l'armurière : carrure de forgeronne, foulard rouille, tablier de cuir brûlé, manches roulées, marteau de rivetage."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push
from lib.talk import act, at, speech

A = np.array


def hammer():
    """Marteau de rivetage, repère d'arme : manche +Z, table +X."""
    h = geo.sweep('manche', [(0, 0, z) for z in np.linspace(-.11, .235, 9)], [.0145, .0140, .0125, .0125, .0130, .0118, .0105, .0105, .0105], 9, (1.15, .9))
    so = Solid((-.09, -.03, .19), (.08, .03, .27), .003)
    so.box((0, 0, .228), (.022, .017, .020), .004, 0)
    so.cone((.02, 0, .228), (.048, 0, .228), .0145, .0190, .006)
    so.box((-.045, 0, .228), (.026, .006, .013), .004, .012)
    t = so.mesh('tete'); push(t, lambda P, N: .0006 * body.NZ(P, 50, 2)); decimate(t, 420)
    return h, t


def build():
    S = rig.human(H=1.72, shoulder=.86, hunch=.08, girth=.95, stance=1.05)
    J, H = S.j, S.H
    F = face.Face(S, width=.94, hollow=.35, jaw=.70, chin=.76, nose=.80, nosew=.80, brow=.38, cheek=1.22, lips=1.35, mouth=.96, eye=1.12, open=.92, age=.10, browz=.003, browh=.70)
    k = Kit('n_maud', 1024, S, 18000)
    peau = mats2.skin('peau', (.43, .245, .170), age=.18, dirt=.14, red=.50, stubble_col=(.085, .045, .028))
    oeil = mats2.eye('oeil', (.060, .085, .115))
    chev = mats2.hair('cheveux', (.150, .058, .026), grey=.25, freq=1200)
    foul = mats.cloth('foulard', (.150, .048, .022), weave=170, soot=.35, mud=.1)
    lin = mats.cloth('chemise', (.200, .172, .130), weave=170, soot=.45, mud=.15)
    toile = mats.cloth('chausses', (.055, .050, .050), weave=150, twill=True, soot=.5, mud=.5)
    tabl = mats.leather('tablier', (.075, .040, .024), wear=.8, soot=.5, mud=.3, edge=.005, burn=.7)
    cuir = mats.leather('cuir', (.050, .031, .021), wear=.8, soot=.4, mud=.7, edge=.004)
    fer = mats.iron('fer', (.16, .152, .145), rust=.3, wear=1.2, soot=.45, edge=.003)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.4, soot=.5, edge=.002)
    bois = mats.wood('bois', (.19, .11, .055), soot=.4, wear=.8, edge=.002)

    k.add(F.skin(5600), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, chev, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(F.brows(L=.0080, n=38, r=.00055), chev, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .008, .054, -.090, 1100, .002, side=.004), F.M), chev, 'head')
    rg, T = np.random.default_rng(4), []
    for sx in (-1, 1):   # mèches aux tempes
        for i in range(5):
            q = i / 4
            T.append(face.lock(F.lay([(sx * (.050 + .010 * q), -.055 + .020 * q, .052), (sx * .066, -.040 + .020 * q, .020), (sx * .070, -.034 + .020 * q, -.015), (sx * (.066 + rg.normal(0, .003)), -.034 + .018 * q, -.045 - .02 * rg.random())], .003), .0048, 4, .55, up=(sx, -.5, 0), pts=7))
    k.add(geo.xf(geo.join(T, 'meches'), F.M), chev, 'head', keep=True, it=0)
    for o in poil.kerchief(F, 1700, .066):
        k.add(geo.xf(o, F.M), foul, 'head')
    # natte épaisse passant sur l'épaule gauche
    q0 = [F.w((.020, .098, -.055)), F.w((.050, .080, -.105)), J['neck'] + A([.088, .030, .040]), J['neck'] + A([.112, -.050, .022]), J['chest'] + A([.108, -.150, .150]), J['chest'] + A([.100, -.178, .060]), J['chest'] + A([.092, -.176, -.030])]
    c = geo.smooth_path(q0, 40)
    t3, sd, up = geo.frames(c)
    v = np.linspace(0, 1, 40)
    env = .0135 * np.interp(v, [0, .08, .8, .93, 1], [.9, 1.1, .9, .45, .7])
    for f in range(3):
        ph = v * 2 * math.pi * 4.5 + f * 2 * math.pi / 3
        path = c + sd * (np.sin(ph) * env * .95)[:, None] + up * (np.sin(2 * ph) * env * .42)[:, None]
        k.add(geo.sweep('natte', path, env * .86, 6, up=(0, 0, 1)), chev, ['head', 'neck', 'chest', 'clavicle_l'], soft=.9, it=5, keep=True)
    k.add(geo.sweep('lien', c[35:38], .0110, 7), foul, 'chest', it=0)
    # bras nus, manches roulées au coude
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        so = Solid(np.minimum(e, w) - .10, np.maximum(e, w) + .10, .0062)
        so.chain([(e - (w - e) * .15, .043), (e * .72 + w * .28, .0475), (e * .35 + w * .65, .0365), (w + (w - e) * .06, .0270)], .02)
        a = so.mesh('avantbras'); decimate(a, 420)
        k.add(face.nude(a), peau, ['upperarm_' + n, 'forearm_' + n, 'hand_' + n], it=4)
        k.add(gear.bracer(S, n, -.06, .16, .058, .006, .004, 5, 18), lin, ['upperarm_' + n, 'forearm_' + n], it=2)
    k.add(gear.bracer(S, 'r', .60, .98, .044, .005, .003, 4, 16), cuir, 'forearm_r')
    k.add(face.hand(S, 'l', 1.08, tri=850), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0135, 1.08, tri=900)), peau, 'hand_r')
    # vêtements
    sh = body.shirt(S, 1.0, .013, chest=1.0, to=.10, tri=2600, amp=.006, seed=6, extra=lambda so: [so.ell(J['chest'] * .62 + J['neck'] * .38 + A([sx * .062, -.088, -.018]), (.060, .052, .060), .045) for sx in (-1, 1)])
    k.add(sh, lin, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, 1.0, .012, tri=1300, amp=.007, seed=7, to=.55), toile, rig.LOWER)
    bt, so = body.boots(S, 1.06, top=.22, tri=700)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    zb = J['hips'][2] + .045 * H
    bi = gear.bib(S, sh, zb - .01, J['chest'][2] + .062 * H, .140, .098, .006, .006, 12, 11)
    k.add(bi, tabl, ['hips', 'spine', 'chest'], den=1.1)
    pan = body.skirt(S, zb + .02, .29 * H, .165, .225, (-.27, .27), 30, 9, .006, .010, 5, .03, 3, sq=(1, .90), freq=6)
    k.add(pan, tabl, body.skirt_bind(S, zb, 1.0), it=4)
    k.add(body.skirt(S, zb + .01, .40 * H, .160, .205, (.27, .73), 20, 7, .006, .012, 6, .03, 8, sq=(1, .90), freq=6), lin, body.skirt_bind(S, zb, .9), it=4)
    b = gear.belt(S, pan, zb + .010, .044, .006, inside=False)
    k.add(b[0], cuir, 'hips'); k.add(b[1:], lait, 'hips')
    # poche à rivets sur la bavette, bretelles
    t = body.bvh(sh)
    for sx in (-1, 1):
        top = J['chest'][2] + .057 * H
        q = geo.smooth_path([(sx * .085, -.6, top), (sx * .092, -.32, top + .10), (sx * .092, -.02, top + .5), (sx * .075, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .10, .6, zb + .04)], 28)
        cen = lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)])
        q, nn = body.drape(t, q, cen, .008)
        k.add(geo.strap('bretelle', q, .028, .005, nn), cuir, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(geo.rivet(q[0] + nn[0] * .005, nn[0], .010), lait, 'chest')
    pc, pr = gear.pouch(A([.165, -.075, zb - .06]), (1, -.6, 0), .085, .10, .05)
    k.add(pc, cuir, 'hips'); k.add(pr, lait, 'hips')
    # pince de forge passée dans la ceinture, gants glissés à droite
    for sg in (-1, 1):
        P = geo.smooth_path([(-.150 + sg * .010, -.120, zb + .115), (-.152 + sg * .006, -.122, zb + .075), (-.155 - sg * .010, -.124, zb + .02), (-.160 - sg * .014, -.128, zb - .16)], 12)
        k.add(geo.sweep('pince', P, [.0065, .0072, .0075] + [.0058] * 9, 6), fer, 'hips')
    for i in range(4):
        k.add(geo.sweep('gant', geo.smooth_path([(-.185, -.060 + i * .017, zb + .01), (-.196, -.062 + i * .019, zb - .05), (-.198 - .004 * i, -.060 + i * .021, zb - .105 - .008 * (i % 3))], 7), [.0105, .0115, .0115, .011, .0105, .0095, .006], 6), cuir, 'hips')
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    h, te = hammer()
    k.add(geo.xf(h, M), bois, 'weapon_r'); k.add(geo.xf(te, M), fer, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S, F)))


def clips(S, F):
    P = Human(S)
    P.extra = F.extra()
    H = S.H
    # Repos : marteau pendant à droite, main gauche sur la hanche.
    W = (A([-.275, -.115, .455 * H]), (-.05, -.93, -.36), (-.10, .35, -.93))
    L = (A([.185, -.055, .565 * H]), (-.35, -.80, .30), (-.55, -.05, -.85))
    m = Moves(P, W, L, H, feet=((.012, -.035, 0), (-.012, .035, 0)), fyaw=(14, -20), crouch=.008, lean=2)
    out = {'Idle': act(m, 6.4, {'head': [(0, (0, 0, 0)), (1.8, (2, 0, 8)), (3.3, (14, 0, -16), True), (4.4, (15, 0, -17), True), (5.4, (0, 0, 0))],
                                'w': [(0, W), (2.6, W, True), (3.5, at(W, (.06, -.12, .12), (.15, -.90, .40), (.2, -.38, -.90)), True), (4.4, at(W, (.06, -.12, .125), (.15, -.88, .46), (.2, -.42, -.88)), True), (5.4, W)]}, blinks=(.9, 3.1, 4.6), look=2)}
    a1 = (A([-.215, -.360, .640 * H]), (.05, -.62, .78), (.15, -.78, -.60))
    a2 = (A([-.120, -.420, .690 * H]), (.35, -.70, .62), (.25, -.62, -.74))
    l1 = (A([.215, -.300, .610 * H]), (.75, -.55, .35), (-.15, -.75, .60))
    out['Talk'] = act(m, 5.8, {
        'w': [(0, W), (.5, a1), (.95, at(a1, (0, -.02, -.05))), (1.4, a2), (1.75, at(a2, (0, -.03, -.06))), (2.2, a2), (2.7, a1), (3.4, W), (5.2, W)],
        's': [(0, L), (2.6, L, True), (3.3, l1), (3.8, at(l1, (.02, -.02, -.03))), (4.3, at(l1, (.01, .0, .02))), (5.1, L)],
        'head': [(0, (0, 0, 0)), (.6, (5, 2, -5)), (1.4, (-3, -3, 4)), (1.8, (6, 0, 2)), (2.6, (0, 4, -3)), (3.4, (4, -4, 6)), (4.2, (-3, 3, 0)), (5.0, (3, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.2, (2, 0, 6)), (2.4, (1, 0, 4)), (3.6, (0, 0, -6)), (5.0, (0, 0, 0))]}, blinks=(.7, 2.3, 3.7, 5.0), jaw=speech(5.8, 1, 9), look=1.5)
    return out
