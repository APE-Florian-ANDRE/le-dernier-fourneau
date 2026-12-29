"""Le vieux Brémond : ancien mineur, petit et cassé, barrette de cuir bouilli, barbe rase, veste rapiécée, lampe éteinte à la ceinture, manche de pioche pour canne."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, face, poil
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import coords, push
from lib.talk import act, at, speech

A = np.array


def barrette(F):
    """Coiffe de mineur en cuir bouilli : calotte raide, bord roulé, patte de lampe sur le front."""
    ob = poil.cap(F, .0165, .060, -.010, 760, .0002, 20, side=.034, name='barrette')
    push(ob, lambda Q, N: (.0016 * body.NZ(Q, 18, 3)).astype(np.float32))
    W = F.o['width']
    u = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    z = np.interp(np.cos(u), [-1, 0, 1], [.000, .038, .062])
    k = np.sqrt(np.clip(1 - ((z - .034) / .10) ** 2, .1, 1))
    bord = geo.sweep('bord', np.stack([np.sin(u) * (.0745 * W + .021) * k, .014 - np.cos(u) * (.0925 + .023) * k, z], 1), .0085, 8, (1.8, .8), up=(0, 0, 1), closed=True)
    pa = geo.box('patte', (0, -.108, .096), (.017, .006, .022), .003, 2, rot=geo.R('X', -14))
    cr = geo.sweep('crochet', geo.smooth_path([(0, -.114, .100), (0, -.132, .096), (0, -.136, .110), (0, -.128, .118)], 8), .0032, 6, up=(1, 0, 0))
    return [ob, bord], [pa, cr]


def lampe():
    """Lampe de mine à huile, éteinte ; crochet en haut, origine à l'anneau."""
    p = [(.0005, -.150), (.030, -.150), (.033, -.142), (.033, -.112), (.026, -.104), (.022, -.100), (.022, -.052), (.027, -.048), (.027, -.040), (.012, -.026), (.0005, -.024)]
    c = geo.lathe('corps', p, 16, cap=(False, False))
    a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    b = [geo.sweep('tige', [(math.cos(t) * .029, math.sin(t) * .029, -.106), (math.cos(t) * .029, math.sin(t) * .029, -.044)], .0021, 5) for t in np.linspace(0, 2 * math.pi, 5)[:-1]]
    b.append(geo.sweep('anneau', np.stack([np.cos(a) * .012, 0 * a, np.sin(a) * .012 - .012], 1), .0024, 5, up=(0, 1, 0), closed=True))
    return c, geo.join(b, 'tiges')


def moves(S, F):
    P = Human(S)
    P.extra = F.extra()
    H = S.H
    W = (A([-.255, -.330, .530 * H]), (.02, -.04, 1.0), (.30, -.95, -.05))
    L = (A([.205, -.075, .530 * H]), (-.25, -.90, .10), (-.35, -.05, -.93))
    return Moves(P, W, L, H, feet=((.010, -.030, 0), (-.010, .034, 0)), fyaw=(15, -18), crouch=.024, lean=7), W, L


def skel():
    S = rig.human(H=1.66, shoulder=.94, hunch=.44, girth=.94, stance=1.08)
    return S, face.Face(S, width=1.0, jaw=1.02, chin=1.05, nose=1.25, nosew=1.25, bridge=1.05, brow=1.25, cheek=1.10, lips=.70, eye=.92, open=.74, age=1.0, hollow=.65, tilt=.08, browh=1.15)


def build():
    S, F = skel()
    J, H = S.j, S.H
    k = Kit('n_bremond', 1024, S, 12800)
    peau = mats2.skin('peau', (.40, .240, .175), age=1.0, dirt=.45, red=.70, stubble=.8, stubble_col=(.33, .31, .28))
    oeil = mats2.eye('oeil', (.085, .120, .135))
    poi = mats2.hair('barbe', (.300, .285, .260), grey=.7, freq=900)
    bouil = mats.leather('barrette', (.050, .030, .019), wear=.95, soot=.6, mud=.2, crack=.8, edge=.005)
    drap = mats.cloth('veste', (.072, .078, .088), weave=140, soot=.55, mud=.5, var=.7)
    piece = mats.cloth('piece', (.150, .095, .050), weave=120, soot=.4, mud=.3)
    foul = mats.cloth('foulard', (.200, .050, .030), weave=160, soot=.4, mud=.1)
    toile = mats.cloth('pantalon', (.100, .080, .058), weave=130, twill=True, soot=.5, mud=.8)
    cuir = mats.leather('cuir', (.055, .034, .022), wear=.9, soot=.5, mud=.8, edge=.004)
    fer = mats.iron('fer', (.16, .150, .140), rust=.55, wear=1.1, soot=.5, edge=.002)
    lait = mats.bronze('laiton', (.40, .24, .10), patina=.6, soot=.5, edge=.002)
    bois = mats.wood('manche', (.185, .110, .055), soot=.45, wear=1.0, edge=.003)

    k.add(F.skin(5000), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, poi, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    k.add(poil.brow_tufts(F, 16, .019, .0018, 9), poi, 'head', keep=True)
    k.add(geo.xf(poil.cap(F, .008, .030, -.080, 420, .0032, side=-.006), F.M), poi, 'head')
    ba, me = poil.beard(F, .060, 1100, 1.02, 6)
    k.add(geo.xf(ba, F.M), poi, poil.beard_bind(F), it=1, keep=True)
    k.add(geo.xf(me, F.M), poi, poil.beard_bind(F), it=0, keep=True)
    c1, c2 = barrette(F)
    for o in c1:
        k.add(geo.xf(o, F.M), bouil, 'head')
    k.add(geo.xf(c2[0], F.M), bouil, 'head', it=0); k.add(geo.xf(c2[1], F.M), fer, 'head', it=0)
    k.add(face.hand(S, 'l', 1.08, curl=(24, 32, 24), tri=740), peau, 'hand_l')
    k.add(face.nude(body.fist(S, 'r', .0160, 1.08, tri=800)), peau, 'hand_r')

    # veste courte de drap, rapiécée, boutons dépareillés
    sh = body.shirt(S, 1.0, .021, belly=.012, to=1.0, tri=1800, amp=.0065, seed=51)
    k.add(sh, drap, rig.UPPER, soft=.2, it=4)
    zb = J['hips'][2] + .045 * H
    k.add(body.skirt(S, zb + .03, .425 * H, .158, .205, (.030, .970), 40, 6, .008, .011, 6, .022, 6, sq=(1, .90), freq=6, flare=.6), drap, body.skirt_bind(S, zb, .95), it=4)
    t = body.bvh(sh)
    q = [body.onto(t, (.014, -1, z), (0, 1, 0), .003) for z in np.linspace(zb + .03, J['chest'][2] + .070 * H, 11)]
    q = [h for h in q if h]
    k.add(geo.strap('patte', [h[0] for h in q], .042, .006, [h[1] for h in q]), drap, ['hips', 'spine', 'chest'], it=2)
    k.add([geo.rivet(h[0] + h[1] * .006, h[1], .0100) for h in q[2::3]], lait, ['hips', 'spine', 'chest'], it=0)
    for x, z, w, hh, s in ((.095, J['chest'][2] - .055, .030, .034, 1), (-.105, zb + .085, .034, .028, 2)):   # pièces cousues
        g = []
        for v in np.linspace(-1, 1, 5):
            row = [body.onto(t, (x + u * w + .003 * math.sin(v * 5 + s), -1, z + v * hh + .003 * math.sin(u * 4 + s)), (0, 1, 0), .004) for u in np.linspace(-1, 1, 6)]
            g.append([r[0] if r else None for r in row])
        if all(p is not None for r in g for p in r):
            k.add(geo.outward(geo.grid('piece', A(g), thick=.003)), piece, ['hips', 'spine', 'chest'], it=2)
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    for n in 'lr':
        e, w = J['el_' + n], J['wr_' + n]
        cu = geo.sweep('revers', np.stack([np.cos(a) * .040, np.sin(a) * .040, 0 * a], 1), .0085, 7, (2.6, .9), up=(0, 0, 1), closed=True)
        k.add(geo.xf(cu, geo.look(e + (w - e) * .88, w - e, (0, 1, 0))), drap, 'forearm_' + n, it=0)
    b = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    c = J['neck'] * .62 + J['head'] * .38
    fo = geo.sweep('foulard', np.stack([np.sin(b) * .070, -np.cos(b) * .072, .008 * np.sin(b * 2 + 1) - .014 * np.cos(b)], 1) + c, .025, 9, (1.35, .8), up=(0, 0, 1), closed=True)
    body.folds(fo, .0035, 26, (1, 1, 3), 3)
    k.add(fo, foul, ['neck', 'head', 'chest'], soft=.8, it=6)
    co = geo.sweep('col', np.stack([np.sin(b) * .092, -np.cos(b) * .088 - .012 * np.clip(np.cos(b), 0, 1), -.030 + .024 * np.clip(-np.cos(b), 0, 1) - .034 * np.clip(np.cos(b), 0, 1) ** 2], 1) + c, .021, 8, (1.8, .55), up=(0, 0, 1), closed=True)
    body.folds(co, .003, 20, (1, 1, 2), 4)
    k.add(co, drap, ['neck', 'chest', 'clavicle_l', 'clavicle_r'], soft=.7, it=6)
    # ceinture, lampe éteinte à gauche, jeton de descente à droite
    g = gear.belt(S, sh, zb + .012, .050, .007, off=.012)
    k.add(g[0], cuir, 'hips'); k.add(g[1:], lait, 'hips')
    la, ti = lampe()
    ML = geo.M4(geo.R('Y', 6), A([.196, -.045, zb - .004]))
    k.add(geo.xf(la, ML), lait, 'hips', it=0); k.add(geo.xf(ti, ML), fer, 'hips', it=0)
    je = geo.lathe('jeton', [(.0005, -.0022), (.0200, -.0022), (.0215, 0), (.0200, .0022), (.0005, .0022)], 16, cap=(False, False))
    k.add(geo.xf(je, geo.look(A([-.100, -.172, zb - .040]), (-.3, -1, .1))), lait, 'hips', it=0)
    k.add(geo.sweep('lacet', [(-.096, -.166, zb + .004), (-.100, -.172, zb - .020)], .0026, 5), cuir, 'hips', it=0)
    # pantalon aux genoux de cuir, gros souliers
    tr = body.trousers(S, .88, .007, tri=1200, amp=.006, seed=52, to=.72)
    k.add(tr, toile, rig.LOWER)
    for n in 'lr':
        kn, an = J['kn_' + n] if 'kn_' + n in J else J['knee_' + n], J['an_' + n] if 'an_' + n in J else J['ankle_' + n]
        u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(-1, 1, 8))
        r = .054
        g = np.stack([kn[0] + np.sin(u * 1.05) * r, kn[1] - np.cos(u * 1.05) * (r + .010) + .012 * v ** 2, kn[2] + v * .058], -1)
        k.add(geo.outward(geo.grid('genou', g, thick=.006)), cuir, ['thigh_' + n, 'shin_' + n], soft=.6, it=3)
    bt, so = body.boots(S, 1.06, top=.165, tri=600)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir, ['foot_' + n, 'toe_' + n], it=2)
    # canne : un manche de pioche sans son fer, réglé pour toucher le sol au repos
    m, W, L = moves(S, F)
    Mw = m.p(m.base())['weapon_r'] @ S.b['weapon_r'].M
    zg = float(Mw[2, 3]) / float(Mw[2, 1])
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    z = np.linspace(-zg + .006, .075, 20)
    st = geo.sweep('manche', np.stack([.004 * np.sin(z * 5), 0 * z, z], 1), np.interp(z, [-zg, -zg + .10, 0, .05, .075], [.0215, .0170, .0160, .0205, .0235]), 9, (1.25, .85))
    k.add(geo.xf(st, M), bois, 'weapon_r')
    k.add(geo.xf(geo.lathe('ferret', [(.0150, -zg), (.0245, -zg + .003), (.0245, -zg + .040), (.0210, -zg + .043)], 12), M), fer, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S, F)), quality=64)


def clips(S, F):
    m, W, L = moves(S, F)
    H = S.H
    Wm = m.world(W)
    # Repos : pesant sur sa canne, il écoute le sol plus qu'il ne regarde.
    out = {'Idle': act(m, 7.2, {'w': [(0, Wm)], 'head': [(0, (0, 0, 0)), (1.8, (9, 6, 6), True), (3.6, (10, 7, 6), True), (4.8, (-3, 0, -10)), (6.2, (0, 0, -4))],
                                'chest': [(0, (0, 0, 0)), (2.2, (3, 0, 2)), (3.8, (3, 0, 2)), (5.0, (0, 0, -3))]}, blinks=(.9, 2.6, 4.6, 6.1), sway=.5, look=1.5, monde='w')}
    o1 = (A([.240, -.330, .590 * H]), (.60, -.70, .15), (-.10, -.60, .79))
    o2 = (A([.215, -.350, .690 * H]), (.20, -.75, .62), (-.45, -.55, -.70))
    bas = (A([.200, -.330, .520 * H]), (.15, -.80, -.58), (-.95, .10, -.30))
    out['Talk'] = act(m, 6.4, {'w': [(0, Wm)],
        's': [(0, L), (.6, o1), (1.1, at(o1, (.02, -.02, .03))), (1.8, bas, True), (2.15, at(bas, (0, -.01, -.05))), (2.5, bas), (2.85, at(bas, (0, -.01, -.05))), (3.5, o2, True), (4.2, at(o2, (.01, -.02, .02)), True), (5.0, o1), (5.8, L)],
        'head': [(0, (0, 0, 0)), (.8, (4, 0, 4)), (1.8, (10, 4, 4)), (2.7, (11, 4, 3)), (3.6, (-5, 0, 0)), (4.3, (-4, -4, -3)), (5.1, (5, 0, 2)), (5.9, (1, 0, 0))],
        'chest': [(0, (0, 0, 0)), (1.8, (5, 0, 3)), (2.8, (5, 0, 3)), (3.7, (-1, 0, -2)), (5.2, (1, 0, 0)), (5.9, (0, 0, 0))]}, blinks=(1.1, 3.0, 4.4, 5.6), jaw=speech(6.4, 23, 9), sway=.5, look=1.2, monde='w')
    # Ouvrage : trois petits coups de canne au sol, puis il penche la tête et attend la réponse.
    up_ = lambda d: at(Wm, (0, 0, d))
    w = [(0, Wm, True)]
    for i in range(3):
        w += [(.5 + i * .62, Wm, True), (.72 + i * .62, up_(.055)), (.86 + i * .62, Wm, True)]
    w += [(3.0, Wm, True), (6.2, Wm, True)]
    out['Work'] = act(m, 6.8, {'w': w, 'head': [(0, (6, 0, 0)), (2.0, (8, 0, 0)), (2.8, (13, 12, 8), True), (4.8, (14, 13, 9), True), (5.6, (-2, 0, -6)), (6.4, (5, 0, -2))],
        'chest': [(0, (3, 0, 0)), (2.0, (3, 0, 0)), (2.9, (7, 0, 5), True), (4.8, (7, 0, 5), True), (5.8, (2, 0, 0))]}, blinks=(.4, 2.4, 5.2), look=.4, sway=.3, monde='w')
    sal = (A([.120, -.170, .885 * H]), (-.30, -.55, .78), (-.86, .10, .42))
    out['Greet'] = act(m, 2.8, {'w': [(0, Wm)], 's': [(0, L), (.4, at(L, (.05, -.12, .18), (-.35, -.60, .70), (-.70, -.45, .20))), (.9, sal, True), (1.35, sal, True), (1.7, at(sal, (.07, -.10, -.02), (-.10, -.55, .83), (-.55, -.45, .55))), (2.6, L)],
        'head': [(0, (0, 0, 0)), (.7, (-6, 0, 0)), (1.2, (7, 0, 2)), (1.8, (0, 0, 0)), (2.6, (0, 0, 0))]}, blinks=(.5, 2.2), jaw=[(0, (0,)), (1.2, (0,)), (1.35, (7,)), (1.55, (0,))], look=.6, sway=.4, monde='w')
    # Marche : pas traînants, la canne portée juste au-dessus du sol.
    out['Walk'] = m.gait(.70, 1.16, .66, .040, bob=.009, sway=.018, twist=4, lean=7, arm=.016, roll=2.8, nod=1.8, pitch=(-9, 25), W=at(W, (0, 0, .035 * H)), drop=.024, ease=.004)
    return out
