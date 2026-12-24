"""Père Anselin, le coffrier : vieil homme voûté, robe de bure, pèlerine, longue barbe, trousseau de clés et bâton."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.solve import ap
from lib.talk import act, at, speech, tend

A = np.array


def key(L=.075, seed=0):
    """Clé forgée pendante : anneau en haut, panneton en bas."""
    a = np.linspace(0, 2 * math.pi, 9, endpoint=False)
    r = .013
    ob = [geo.sweep('boucle', [(math.cos(t) * r, 0, math.sin(t) * r) for t in a], .0028, 4, up=(0, 1, 0), closed=True),
          geo.sweep('tige', [(0, 0, -r), (0, 0, -L)], .0032, 5), geo.box('panneton', (.009, 0, -L + .010), (.009, .0018, .008 + .002 * seed), .0006, 1)]
    return geo.join(ob, 'cle')


def moves(S, F):
    P = Human(S)
    P.extra = F.extra()
    H = S.H
    W = (A([-.300, -.330, .600 * H]), (.02, -.04, 1.0), (.30, -.95, -.05))
    L = (A([.120, -.255, .565 * H]), (-.30, -.80, .45), (-.92, -.25, -.20))
    return Moves(P, W, L, H, feet=((.008, -.030, 0), (-.008, .030, 0)), fyaw=(12, -14), crouch=.018, lean=5), W, L


def skel():
    S = rig.human(H=1.74, shoulder=.90, hunch=.50, girth=.88, stance=.95)
    return S, face.Face(S, width=.96, jaw=.92, chin=.95, nose=1.22, nosew=1.10, bridge=1.12, brow=1.15, cheek=1.05, lips=.72, eye=.94, open=.80, age=1.0, hollow=.9, tilt=.10)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_anselin', 1024, S, 16500)
    peau = mats2.skin('peau', (.44, .275, .205), age=1.0, dirt=.15, red=.60, stubble_col=(.36, .34, .31))
    oeil = mats2.eye('oeil', (.110, .135, .150))
    poi = mats2.hair('barbe', (.330, .310, .280), grey=.6, freq=900)
    bure = mats.cloth('bure', (.085, .060, .040), weave=130, soot=.35, mud=.6, var=.7)
    pel = mats.cloth('pelerine', (.045, .050, .062), weave=130, soot=.3, mud=.1, var=.7)
    lin = mats.cloth('lin', (.215, .185, .140), weave=170, soot=.3, mud=.1)
    corde = mats2.rope('corde', (.25, .19, .11), turns=70)
    cuir = mats.leather('cuir', (.050, .031, .021), wear=.8, soot=.4, mud=.8, edge=.004)
    fer = mats.iron('fer', (.17, .160, .150), rust=.35, wear=1.2, soot=.4, edge=.0015)
    lait = mats.bronze('laiton', (.42, .25, .10), patina=.45, soot=.4, edge=.002)
    bois = mats.wood('baton', (.150, .088, .045), soot=.4, wear=.9, edge=.003)

    k.add(F.skin(5600), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poi, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(poil.brow_tufts(F), poi, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .008, .070, -.080, 620, .0035, side=.018, bald=.062), F.M), poi, 'head')
    ba, me = poil.beard(F, .17, 1500, 1.0, 2)
    k.add(geo.xf(ba, F.M), poi, poil.beard_bind(F), it=1, keep=True)
    k.add(geo.xf(me, F.M), poi, poil.beard_bind(F), it=0, keep=True)
    # robe de bure : buste, manches larges, jupe aux chevilles
    sh = body.shirt(S, 1.02, .022, belly=.03, to=.80, tri=2300, amp=.009, seed=8)
    k.add(sh, bure, rig.UPPER, soft=.2, it=4)
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        M = geo.look(e, w - e, (0, 1, 0))
        L_ = np.linalg.norm(w - e)
        a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        rows = [np.stack([np.cos(a) * r, np.sin(a) * r * 1.05 + dr * (np.sin(a) < 0) * -0, np.full(18, q * L_)], 1) for q, r, dr in ((.35, .050, 0), (.60, .056, 0), (.85, .064, 0), (.97, .070, 0))]
        k.add(geo.xf(geo.outward(geo.grid('manche', A(rows), True, thick=.005)), M), bure, 'forearm_' + n)
        k.add(gear.bracer(S, n, .70, 1.0, .040, .003, .0, 3, 14), lin, 'forearm_' + n)
    k.add(face.hand(S, 'l', 1.02, curl=(26, 34, 26), tri=800), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0150, 1.02, tri=850)), peau, 'hand_r')
    zb = J['hips'][2] + .045 * H
    jp = body.skirt(S, zb + .03, .060 * H, .150, .245, (0, 1), 54, 13, .007, .018, 9, .03, 4, sq=(1, .90), freq=9)
    k.add(jp, bure, body.skirt_bind(S, zb, .8), it=5)
    bt, so = body.boots(S, .98, top=.13, tri=520)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    # pèlerine à capuchon rabattu
    pl = body.shirt(S, 1.03, .046, to=0, sleeves='', neck=False, tri=1500, amp=.009, seed=9, hem=J['chest'][2] + .005,
                    extra=lambda so: [so.chain([(J['neck'] * .5 + J['sh_' + n] * .5 + A([0, .010, .012]), .090), (J['sh_' + n], .098), (J['sh_' + n] * .55 + J['el_' + n] * .45, .104)], .04) for n in 'lr'])
    k.add(pl, pel, rig.TORSO[1:] + ['clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r'], soft=.3, it=6)
    c = J['neck'] * .72 + J['head'] * .28
    a = np.linspace(0, 2 * math.pi, 34, endpoint=False)
    bk = np.clip(np.cos(a - math.pi), 0, 1)
    P = np.stack([np.sin(a) * .096, -np.cos(a) * (.092 + .034 * bk) + .006, .018 - .045 * bk + .018 * np.cos(a) * -1 * (1 - bk)], 1) + c
    cp = geo.sweep('capuchon', P, .030 + .030 * bk, 12, (.8, 1.15), up=(0, 0, 1), closed=True)
    body.folds(cp, .006, 18, (1, 1, 2.2), 3)
    k.add(cp, pel, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    fb = body.onto(body.bvh(cp), c + A([0, -.6, -.035]), (0, 1, 0), .004)
    if fb:
        k.add(geo.xf(geo.lathe('fermail', [(.0170, 0), (.0170, .003), (.0120, .006), (.0090, .004), (.0004, .009)], 14, cap=(False, False)), geo.look(*fb)), lait, 'chest')
    # corde de taille, pans, trousseau de clés
    k.add(gear.rope_coil(jp, (0, J['hips'][1], zb + .015), (0, .02, 1), 2, .0085, off=.008, n=30, gap=.017), corde, 'hips')
    for x, L_ in ((.050, .34), (.066, .28)):
        Q = geo.smooth_path([(x, -.158, zb + .01), (x + .006, -.186, zb - L_ * .4), (x + .010, -.206, zb - L_)], 9)
        k.add(geo.sweep('brin', Q, [.0075] * 7 + [.0135, .010], 6), corde, body.skirt_bind(S, zb, .8), it=0)
    ck = A([-.115, -.150, zb - .015])
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([np.cos(a) * .034, 0 * a, np.sin(a) * .034 - .030], 1) + ck, .0032, 5, up=(0, 1, 0), closed=True), fer, 'hips')
    for i in range(5):
        an = -90 + (i - 2) * 24
        p = ck + A([math.cos(math.radians(an)) * .034, -.004 - .003 * (i % 2), math.sin(math.radians(an)) * .034 - .036])
        k.add(geo.xf(key(.062 + .012 * (i % 3), i % 3), geo.M4(geo.R('Y', (i - 2) * -9) @ geo.R('Z', 25 * i), p)), fer if i % 2 else lait, 'hips')
    # bâton : longueur réglée pour toucher le sol au repos
    m, W, L = moves(S, F)
    Mw = m.p(m.base())['weapon_r'] @ S.b['weapon_r'].M
    zg = float(Mw[2, 3]) / float(Mw[2, 1])
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    z = np.linspace(-zg + .012, .52, 24)
    st = geo.sweep('baton', np.stack([.008 * np.sin(z * 5), .006 * np.sin(z * 6.5 + 1), z], 1) * A([1, 1, 1]), .0150 + .0022 * np.sin(z * 17) + .0010 * np.sin(z * 41), 9)
    k.add(geo.xf(st, M), bois, 'weapon_r')
    k.add(geo.xf(geo.lathe('ferret', [(.0095, -zg), (.0165, -zg + .004), (.0185, -zg + .050), (.0165, -zg + .054)], 12), M), fer, 'weapon_r')
    cr = geo.smooth_path([(.004, 0, .50), (.004, 0, .55), (-.030, 0, .600), (-.075, 0, .590), (-.085, 0, .545), (-.055, 0, .525)], 20)
    k.add(geo.xf(geo.sweep('crosse', cr, np.linspace(.0165, .0085, 20), 9, up=(0, 1, 0)), M), bois, 'weapon_r')
    k.add(geo.xf(geo.lathe('virole', [(.0185, .488), (.0200, .492), (.0200, .508), (.0185, .512)], 12), M), lait, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S, F)))


def clips(S, F):
    m, W, L = moves(S, F)
    H = S.H
    # Repos : appuyé sur son bâton, une main sur la barbe basse, regard qui dodeline.
    out = {'Idle': act(m, 7.0, {'head': [(0, (0, 0, 0)), (2.0, (5, 0, 8)), (3.4, (8, 4, -4)), (5.2, (2, -3, -10)), (6.4, (0, 0, 0))],
                                's': [(0, L), (2.6, L, True), (3.4, at(L, (-.02, -.030, .055))), (3.9, at(L, (-.02, -.035, .010))), (4.5, at(L, (-.02, -.030, .050))), (5.4, L)]}, blinks=(.8, 2.4, 4.4, 5.9), sway=.6, look=2)}
    o1 = (A([.250, -.370, .600 * H]), (.85, -.40, .20), (.05, -.90, .30))
    o2 = (A([.140, -.390, .720 * H]), (.10, -.35, .93), (-.10, -.93, -.30))
    out['Talk'] = act(m, 6.2, {
        's': [(0, L), (.6, o1), (1.2, at(o1, (.03, -.02, .03))), (1.9, at(o1, (-.01, 0, -.02))), (2.6, o2, True), (3.0, at(o2, (0, -.03, -.03))), (3.4, o2), (3.8, at(o2, (0, -.03, -.03))), (4.6, o1), (5.6, L)],
        'head': [(0, (0, 0, 0)), (.7, (6, 3, 4)), (1.5, (-3, -4, -3)), (2.3, (6, 0, 0)), (3.0, (-2, 5, 5)), (3.7, (8, 0, 0)), (4.6, (-2, -5, -4)), (5.5, (4, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.2, (2, 0, -3)), (2.9, (4, 0, 3)), (4.4, (1, 0, -2)), (5.6, (0, 0, 0))]}, blinks=(1.0, 2.5, 4.1, 5.4), jaw=speech(6.2, 5, 10), sway=.5, look=1.5)
    # Rangement : penché vers le coffre, il en essuie le couvercle, tâte la serrure, se redresse.
    Wm, Lm = m.world(W), m.world(L)
    e1, e2 = (A([.200, -.900, .845]), (-.97, .15, 0), (-.15, -.97, -.08)), (A([.030, -.885, .845]), (-.90, .42, 0), (-.42, -.90, -.08))
    se = (A([.100, -.860, .800]), (-.95, .10, .20), (-.05, -.88, -.45))
    out['Work'] = act(m, 7.2, {'s': [(0, Lm), (.45, at(Lm, (.08, -.14, .06), (-.7, -.5, .4), (-.6, -.75, -.1))), (1.0, e1), (1.45, e2), (1.9, e1), (2.35, e2), (2.8, e1), (3.3, se, True), (3.6, at(se, (0, -.006, .018)), True), (3.9, se, True), (4.2, at(se, (0, -.006, .018)), True), (4.8, at(Lm, (.08, -.14, .02), (-.7, -.5, .4), (-.6, -.75, -.1))), (5.6, Lm)],
        'w': [(0, Wm)],
        'hip': [(0, (0, 0, 0)), (1.0, (0, .035, -.025), True), (4.2, (0, .035, -.028), True), (5.3, (0, 0, 0))],
        'hipr': [(0, (0, 0, 0)), (1.0, (15, 0, -3), True), (4.2, (15, 0, -3), True), (5.3, (0, 0, 0))], 'spine': [(0, (0, 0, 0)), (1.0, (9, 0, -3), True), (4.2, (9, 0, -3), True), (5.3, (0, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.0, (6, 0, -4)), (1.45, (6, 0, -8)), (1.9, (6, 0, -4)), (2.35, (6, 0, -8)), (2.8, (6, 0, -4)), (4.2, (7, 0, -5)), (5.3, (0, 0, 0))],
        'head': [(0, (0, 0, 0)), (1.0, (4, 0, 4)), (2.4, (4, 0, -3)), (3.4, (10, 6, 2)), (4.2, (10, 6, 2)), (5.2, (-3, 0, 0)), (6.0, (6, 0, -8)), (6.7, (2, 0, 0))]}, blinks=(.6, 2.6, 4.4, 6.1), look=.8, sway=.4, monde='ws')
    co = (A([.075, -.335, .690 * H]), (-.30, -.10, .95), (-.92, -.05, -.25))
    out['Greet'] = act(m, 2.8, {'w': [(0, Wm)], 's': [(0, Lm), (.7, co, True), (1.0, at(co, (0, -.06, -.02))), (1.6, at(co, (0, -.06, -.02))), (2.6, Lm)], 'spine': [(0, (0, 0, 0)), (.6, (0, 0, 0)), (1.15, (9, 0, 0)), (1.5, (8, 0, 0)), (2.3, (0, 0, 0))],
        'chest': [(0, (0, 0, 0)), (.6, (-2, 0, 0)), (1.15, (8, 0, 0)), (1.5, (7, 0, 0)), (2.3, (0, 0, 0))], 'head': [(0, (0, 0, 0)), (.5, (-5, 0, 0)), (1.15, (12, 0, 0)), (1.6, (8, 0, 0)), (2.3, (-2, 0, 0))]}, blinks=(1.05, 2.3), look=.6, sway=.5, monde='ws')
    g = tend(H)
    out['Give'] = act(m, 3.0, {'w': [(0, Wm)], 's': [(0, L), (.35, at(L, (.02, -.02, .02))), (.95, g), (1.2, at(g, (0, -.012, -.012))), (1.95, g), (2.8, L)],
        'chest': [(0, (0, 0, 0)), (1.0, (5, 0, -7)), (1.9, (4, 0, -6)), (2.8, (0, 0, 0))], 'head': [(0, (0, 0, 0)), (.8, (4, 0, 4)), (1.3, (-5, 3, 4)), (1.8, (6, 2, 3)), (2.8, (0, 0, 0))]}, blinks=(.6, 2.2), look=.6, sway=.5, monde='w')
    p0, p1 = (A([.265, -.270, .740 * H]), (-1, -.15, .15), (.15, -.45, .88)), (A([.300, -.200, .890 * H]), (-1, -.10, .15), (.15, -.15, .98))
    up_ = at(Wm, (0, 0, .075))
    out['Cheer'] = act(m, 2.0, {'s': [(0, p0), (.35, p1), (.8, p0), (1.0, p0), (1.35, p1), (1.8, p0)], 'w': [(0, Wm, True), (.30, up_), (.55, Wm, True), (1.0, Wm, True), (1.30, up_), (1.55, Wm, True)],
        'chest': [(0, (2, 0, 0)), (.35, (-5, 0, 0)), (.8, (2, 0, 0)), (1.35, (-5, 0, 0)), (1.8, (2, 0, 0))], 'head': [(0, (3, 0, -3)), (.4, (-8, 0, 0)), (1.0, (3, 0, 3)), (1.4, (-8, 0, 0))]}, blinks=(.9,), jaw=[(0, (2,)), (.35, (10,)), (.8, (3,)), (1.35, (10,)), (1.8, (2,))], look=1, sway=.6, monde='w')
    # Marche : pas courts, le bâton porté juste au-dessus du sol.
    out['Walk'] = m.gait(.70, 1.20, .66, .042, bob=.008, sway=.016, twist=4, lean=6, arm=.014, roll=2.4, nod=1.6, pitch=(-10, 26), W=at(W, (0, 0, .035 * H)), drop=.024, ease=.004)
    return out
