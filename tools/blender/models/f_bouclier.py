"""Le Bouclier de fonte : fondeur coiffé d'une poche de coulée renversée, qui pousse devant lui la porte arrachée de son four, tenue à deux mains par sa barre."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Human, m2q, q2m
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate
from lib.rig import unit

A = np.array
BAR = .40          # écart des deux mains sur la barre
MID = BAR / 2      # milieu de la porte, compté depuis la main droite
FWD = .095         # la fonte devant les poings
LOW, TOP = -.60, .47


def poche():
    """Poche de coulée renversée sur la tête : cuve évasée, bec, couture rivetée, fente de vue. Repère de tête, 1,80 m."""
    cuve = geo.lathe('cuve', [(.126, -.078), (.136, -.074), (.137, -.060), (.128, -.052), (.122, .020), (.112, .100), (.100, .150), (.070, .168), (.0008, .172)], 30, thick=.009,
                     wob=lambda P: P + .0045 * body.NZ(P.astype(np.float32), 14, 5)[..., None] * A([1, 1, .5]))
    cercle = geo.lathe('cercle', [(.119, .034), (.127, .036), (.125, .056), (.117, .058)], 30, thick=.004)
    joint = geo.strap('couture', [(0, y, z) for y, z in ((-.137, -.070), (-.129, -.045))] + [(0, -.126, .010), (0, -.118, .080), (0, -.106, .140)], .020, .006, (0, -1, .1))
    bec = geo.sweep('bec', geo.smooth_path([(.098, .010, .128), (.118, .012, .150), (.150, .016, .172)], 7), [.030, .027, .024, .022, .020, .018, .015], 9, (1, .62))
    vis = [geo.rivet((math.sin(a) * .126, -math.cos(a) * .126, .046), (math.sin(a), -math.cos(a), 0), .007) for a in np.linspace(.4, 5.9, 9)]
    fente = geo.box('fente', (0, -.119, -.014), (.058, .010, .0075), .002, 1)
    lid = geo.box('paupiere', (0, -.129, .006), (.068, .009, .007), .003, 1)
    return cuve, [cercle, joint, bec, *vis, lid], fente


def W3(lat, up, fwd):
    """Repère de la porte (de côté, vers le haut, vers l'avant) vers celui de l'arme."""
    return A([fwd, -up, lat])


def demi(u):
    """Demi-largeur de la porte à la hauteur u (0 bas, 1 haut) : montants droits, haut cintré."""
    return .355 * (1 if u < .62 else math.sqrt(max(.10, 1 - ((u - .62) / .40) ** 2)))


def bombe(x, h):
    return FWD + .050 * (1 - (x / .355) ** 2) + .012 * math.cos(h * 3)


def porte():
    us, vs = np.linspace(0, 1, 26), np.linspace(-1, 1, 19)
    pt = lambda u, v, d=0.: W3(MID + demi(u) * v, LOW + (TOP - LOW) * u, bombe(demi(u) * v, u) + d)
    rows = [[pt(u, v, .0035 * math.sin(v * 9 + u * 13) * math.sin(u * 17)) for v in vs] for u in us]
    panneau = geo.outward(geo.grid('panneau', A(rows), False, thick=.020))
    bord = [pt(u, 1, .006) for u in us] + [pt(1, v, .006) for v in np.linspace(1, -1, 9)[1:-1]] + [pt(u, -1, .006) for u in us[::-1]]
    fer = [geo.sweep('cadre', A(bord), .019, 7), geo.sweep('seuil', A([pt(0, v, .006) for v in vs]), .021, 7)]
    for u in (.20, .56):      # pentures rivetées ; leurs gonds arrachés dépassent d'un côté
        n = A([1., 0, 0])
        P = A([pt(u, v, .020) for v in np.linspace(-.98, .90, 16)])
        fer.append(geo.strap('penture', P, .062, .014, np.tile(n, (16, 1))))
        fer.append(geo.sweep('gond', A([W3(MID - .385, LOW + (TOP - LOW) * u + d, FWD + .012) for d in (-.045, 0, .045)]), .024, 10))
        fer += [geo.rivet(pt(u, v, .034), n, .013) for v in (-.80, -.45, 0, .45, .80)]
    c = pt(.80, 0, .0)
    ring = geo.lathe('oeil', [(.052, -.008), (.074, -.006), (.076, .024), (.066, .032), (.052, .026)], 22, thick=.004)
    to = geo.R('Y', 90)       # axe du tour vers l'avant
    fer.append(geo.xf(ring, geo.M4(to, tuple(c))))
    for d in (-.022, .022):   # grille du regard
        fer.append(geo.sweep('grille', A([c + W3(d, h, .020) for h in (-.055, 0, .055)]), .0055, 6))
    regard = geo.xf(geo.lathe('regard', [(.0008, .010), (.030, .011), (.054, .008)], 20), geo.M4(to, tuple(c)))
    barre = geo.sweep('barre', A([W3(x, 0, 0) for x in np.linspace(-.10, BAR + .10, 10)]), .0165, 9)
    for x in (-.095, BAR + .095):
        fer.append(geo.sweep('patte', A([W3(x, 0, -.012), W3(x, 0, .045), W3(x, 0, bombe(x - MID, .6) - .004)]), .017, 8))
    gaines = [geo.sweep('gaine', A([W3(x + d, 0, 0) for d in np.linspace(-.062, .062, 10)]), [.0195 + .0012 * (i % 2) for i in range(10)], 10) for x in (0, BAR)]
    return panneau, fer, regard, barre, gaines


def skel():
    return rig.human(H=1.90, shoulder=1.22, hunch=.42, girth=1.20, stance=1.15, neck=.70)


def build():
    S = skel()
    J = S.j
    k = Kit('f_bouclier', 1024, S, 19000)
    fonte = mats.iron('fonte', (.12, .113, .108), rust=.52, wear=1.1, soot=.45, edge=.004)
    plaque = mats.iron('plaque', (.15, .14, .13), rust=.62, wear=1.2, soot=.4, edge=.004, blood=.15)
    cuir = mats.leather('tablier', (.060, .048, .040), wear=.7, soot=.30, mud=.6, edge=.006, burn=.8, blood=.25)
    cuir2 = mats.leather('bottes', (.050, .032, .022), wear=.8, soot=.4, mud=1.0, edge=.006)
    laine = mats.cloth('laine', (.150, .075, .055), weave=120, soot=.38, mud=.3)
    toile = mats.cloth('chausses', (.062, .054, .046), weave=130, twill=True, soot=.4, mud=1.0)
    coiffe = mats.leather('col', (.075, .045, .030), wear=.9, soot=.4, mud=.1, edge=.006)
    peau = mats2.skin('peau', (.270, .175, .135), age=.7, dirt=.9, red=.7, pallor=.22, scars=1.0)
    feu = sourd.lueur()
    bande = mats2.linen('bandes', (.27, .22, .155), soot=.6, blood=.4, band=.028)

    sh = body.shirt(S, 1.08, .020, belly=.030, to=.02, tri=3000, amp=.010)
    k.add(sh, laine, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, 1.02, .016, tri=2100, baggy=.004), toile, ['hips', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r'])
    bt, so = body.boots(S, 1.12, top=.215, tri=950)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
    for n in 'lr':   # bras nus, noueux
        so = Solid(np.minimum(J['sh_' + n], J['wr_' + n]) - .12, np.maximum(J['sh_' + n], J['wr_' + n]) + .12, .0075)
        body.arms(so, S, 1.16, .0, 1.08, side=n)
        a_, b_, w_ = J['sh_' + n], J['el_' + n], J['wr_' + n]
        so.ell(a_ * .45 + b_ * .55 + A([0, -.014, 0]), (.052, .054, .078), .03)
        so.ell(b_ * .70 + w_ * .30, (.054, .054, .070), .03)
        ar = so.mesh('bras'); decimate(ar, 1000)
        body.dominant_uv(ar, S, ['upperarm_' + n, 'forearm_' + n])
        k.add(ar, peau, ['clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4, keep=True)
    # tablier : bavette, pan de cuir, bretelles, ceinturon
    zb = J['hips'][2] + .035 * S.H
    bib = gear.bib(S, sh, zb - .01, J['chest'][2] + .055 * S.H, .150, .105, .007, .007, 12, 11)
    k.add(bib, cuir, ['hips', 'spine', 'chest'], den=1.1)
    pan = body.skirt(S, zb + .02, .50, .185, .235, (-.24, .24), 26, 9, .007, .010, 5, .07, 3, sq=(1, .90), freq=9)
    k.add(pan, cuir, body.skirt_bind(S, zb, 1.0), it=4)
    back = body.skirt(S, zb + .01, .66, .180, .215, (.27, .73), 20, 7, .006, .014, 6, .10, 8, sq=(1, .90), freq=8)
    k.add(back, laine, body.skirt_bind(S, zb, .9), it=4)
    b = gear.belt(S, pan, zb + .012, .050, .008, (0, .02, 0), inside=False)
    b[0] = b[0]
    k.add(b[0], cuir2, 'hips')
    k.add(b[1:], plaque, 'hips')
    for sx in (-1, 1):
        top = J['chest'][2] + .050 * S.H
        P = [(sx * .092, -.6, top), (sx * .10, -.35, top + .10), (sx * .10, -.02, top + .5), (sx * .08, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .11, .6, zb + .04)]
        t = body.bvh(sh)
        cen = lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)])
        q, nn = body.drape(t, geo.smooth_path(P, 30), cen, .008)
        k.add(geo.strap('bretelle', q, .034, .006, nn), cuir2, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(geo.rivet(q[0] + nn[0] * .006, nn[0], .012), plaque, 'chest')
    pc, pr = gear.pouch(A([-.20, -.06, zb - .06]), (-1, -.35, 0), .085, .10, .05)
    k.add(pc, cuir2, 'hips'); k.add(pr, plaque, 'hips')
    # épaulière gauche, brassards
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'r', 3, .112, 1.10)):
        bd = {0: {'clavicle_r': .7, 'upperarm_r': .3}, 1: {'clavicle_r': .35, 'upperarm_r': .65}, 2: {'upperarm_r': 1.0}}[i]
        for o in (ob, rv):
            k.add(o, plaque, lambda P, bd=bd: dict(bd), it=0)
    for n in 'lr':
        k.add(body.fist(S, n, .0185, 1.13, tri=1150, thick=.002), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .46, 1.0, .061, .0, .004, 7, 14), bande, ['forearm_' + n, 'hand_' + n], it=2)
        k.add(gear.bracer(S, n, .50, .60, .065, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
        k.add(gear.bracer(S, n, .82, .92, .066, .004, .0, 3, 14), plaque if n == 'r' else cuir2, 'forearm_' + n)
    # tête : crâne perdu dans la braise d'une lampe de mine, col de cuir rembourré
    k.add(gear.hood(S, False, -.024, .045, tri=1500, amp=.007, wide=1.08), coiffe, gear.HOOD_BIND(S), it=5)
    cuve, reste, f = poche()
    k.add(sourd.crane(S), peau, gear.HOOD_BIND(S), it=4, keep=True)
    k.add(gear.head_piece(S, cuve), fonte, 'head', den=1.4, keep=True)
    k.add([gear.head_piece(S, o) for o in reste], plaque, 'head', keep=True)
    k.add(sourd.braise(S, (.062, .086, .106)), feu, 'head', keep=True)
    k.add(gear.head_piece(S, f), feu, 'head', keep=True)
    u = np.linspace(0, 1, 30, endpoint=False) * 2 * math.pi
    rows = [np.stack([J['neck'][0] + np.sin(u) * rr, J['neck'][1] + .006 - np.cos(u) * rr * .94, J['neck'][2] + z + 0 * u - .022 * np.cos(u)], 1) for rr, z in ((.150, -.050), (.158, -.022), (.152, .006), (.128, .020), (.104, .010))]
    k.add(geo.outward(geo.grid('bourrelet', A(rows), True, thick=.012)), coiffe, ['chest', 'neck', 'clavicle_l', 'clavicle_r'], it=3)
    # arme
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    panneau, fer, regard, barre, gaines = porte()
    k.add(geo.xf(panneau, M), fonte, 'weapon_r', den=1.3, keep=True)
    for o in fer:
        k.add(geo.xf(o, M), plaque, 'weapon_r')
    k.add(geo.xf(regard, M), feu, 'weapon_r', keep=True)
    k.add(geo.xf(barre, M), plaque, 'weapon_r')
    for o in gaines:
        k.add(geo.xf(o, M), cuir2, 'weapon_r')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def lacher(S, clip, yaw=0, away=(0, 0)):
    """La porte quitte les mains, se pose sur sa tranche, bascule face contre terre et rebondit à peine."""
    T, f, loop = clip
    B = S.b['weapon_r'].M
    M0 = f(0.0)['weapon_r'] @ B
    bout = A([(FWD + d, MID + w, h) for d in (-.02, .10) for w in (-.38, 0, .38) for h in (LOW - .02, 0, TOP + .02)] + [(0, MID + w, 0) for w in (-.3, .3)])
    cen = M0[:3, 3] + M0[:3, :3] @ A([FWD, MID, 0])

    def g(t):
        D = f(t)
        k = min(1, t / .22)
        e = k * k * (3 - 2 * k)
        u = np.clip((t - .16) / .62, 0, 1)
        a = 90 * u ** 2.3
        if t > .78:
            a -= 5 * math.sin(math.pi * min(1, (t - .78) / .20))
        R = geo.R('Z', yaw * e)[:3, :3] @ geo.R('X', a)[:3, :3] @ A([[0, 1, 0], [-1, 0, 0], [0, 0, 1.]])
        qa, qb = m2q(M0), m2q(np.block([[R, np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]]))
        qb = qb if qa @ qb > 0 else -qb
        if e < 1:
            R = q2m(unit(qa * (1 - e) + qb * e))
        W = np.eye(4)
        W[:3, :3] = R
        # Le bas de la porte reste où il s'est posé ; le reste bascule autour.
        pied = A([cen[0] + away[0] * e, cen[1] + away[1] * e, 0])
        q = R @ A([FWD, MID, LOW * min(1, .15 + e)])
        W[:3, 3] = pied - q
        low = (bout @ R.T)[:, 2].min()
        sol = .004 - low
        W[2, 3] = M0[2, 3] * (1 - e) + sol * e if t < .22 else sol
        W[2, 3] = max(W[2, 3], sol)
        D['weapon_r'] = W @ np.linalg.inv(B)
        return D
    return T, g, loop


def clips(S):
    J, H = S.j, S.H
    P = Human(S, two=(BAR, geo.R('X', 180)))
    c = J['chest']
    z = c[2]
    W = (A([-MID, -.36, z - .13]), (1, 0, 0), (0, -1, .06))
    L = (A([.32, -.20, z - .22]), (0, -1, .1), (.3, -.1, -1))
    m = Moves(P, W, L, H, feet=((.03, -.14, 0), (-.04, .13, 0)), crouch=.030, lean=9, rest={'el_r': (-.75, .35, -.55), 'el_l': (.75, .35, -.55)})
    m.S = L
    out = {'Idle': m.idle(3.4, .9, 6)}
    out['Walk'] = m.gait(1.2, 1.16, .64, .09, bob=.011, sway=.020, twist=4, lean=10, arm=.008, limp=.02)
    m.around(out, (.95, 1.10), (.85, .78), lean=10, arm=.005)
    Wr = (A([-MID, -.40, z - .11]), (1, 0, 0), (0, -1, .02))
    out['Run'] = m.gait(2.8, .72, .40, .14, True, bob=.018, sway=.010, twist=5, lean=20, arm=.010, W=Wr, pitch=(-10, 46), drop=.055)
    # Poussée : il se tasse derrière la fonte, puis la jette en avant, impact à la moitié du clip.
    tas = (A([-MID, -.33, z - .12]), (1, 0, 0), (0, -1, .16))
    hit = (A([-MID, -.59, z - .02]), (1, 0, 0), (0, -1, -.05))
    out['Attack_A'] = m.keyed(1.4, {
        'w': [(0, W), (.30, tas), (.42, m.dw(tas, (0, .02, -.02)), True), (.50, hit), (.60, m.dw(hit, (0, .02, -.02))), (.84, m.dw(W, (0, -.02, 0))), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.32, (0, .07, -.025)), (.42, (0, .08, -.028)), (.50, (0, -.08, -.03)), (.62, (0, -.09, -.045)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.40, (4, 0, -8)), (.50, (8, 0, 6)), (.62, (9, 0, 6)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.40, (8, 0, -5)), (.50, (4, 0, 4)), (.62, (7, 0, 4)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.40, (8, 0, -6)), (.50, (6, 0, 5)), (.62, (9, 0, 5)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.40, (-16, 0, 8)), (.50, (-14, 0, -6)), (.62, (-18, 0, -6)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.36, (0, 0, 0), True), (.44, (0, -.07, .04)), (.50, (0, -.13, 0), True), (.74, (0, -.13, 0), True), (.86, (0, -.05, .03)), (.96, (0, 0, 0), True)],
        'fr_l': [(0, (0, 0, 0)), (.37, (0, 0, 0)), (.44, (-14, 0, 0)), (.505, (0, 0, 0)), (.74, (0, 0, 0)), (.86, (12, 0, 0)), (.96, (0, 0, 0))],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.52, (26, 0, 0)), (.66, (28, 0, 0)), (.9, (0, 0, 0))]})
    # Écrasement : la porte monte au-dessus de la tête, le ventre est nu, puis elle s'abat à plat.
    haut = (A([-MID, -.14, z + .50]), (1, 0, 0), (0, -.35, .94))
    haut2 = (A([-MID, -.06, z + .53]), (1, 0, 0), (0, -.10, .99))
    bas = (A([-MID, -.56, z - .28]), (1, 0, 0), (0, -.62, -.78))
    out['Attack_B'] = m.keyed(1.9, {
        'w': [(0, W), (.10, m.dw(W, (0, .03, -.06))), (.28, haut), (.43, haut2, True), (.47, (A([-MID, -.46, z + .30]), (1, 0, 0), (0, -.98, .2))), (.50, bas), (.60, m.dw(bas, (0, 0, -.02)), True), (.74, m.dw(bas, (0, .02, .01)), True), (1, W, True)],
        'hip': [(0, (0, 0, 0)), (.12, (0, .02, -.03)), (.40, (0, .04, .012)), (.50, (0, -.10, -.07)), (.60, (0, -.12, -.11)), (.74, (0, -.11, -.10)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.40, (-6, 0, 0)), (.52, (10, 0, 0)), (.62, (14, 0, 0)), (.76, (13, 0, 0)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.40, (-10, 0, 0)), (.52, (10, 0, 0)), (.62, (15, 0, 0)), (.76, (14, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.40, (-13, 0, 0)), (.52, (10, 0, 0)), (.62, (15, 0, 0)), (.76, (14, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.40, (10, 0, 0)), (.52, (-18, 0, 0)), (.62, (-24, 0, 0)), (.76, (-24, 0, 0)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.38, (0, 0, 0), True), (.45, (0, -.09, .06)), (.50, (0, -.17, 0), True), (.80, (0, -.17, 0), True), (.89, (0, -.07, .04)), (.97, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.42, (0, 0, 0)), (.54, (24, 0, 0)), (.76, (24, 0, 0)), (.92, (0, 0, 0))]})
    out['Hit'] = m.hit()
    # Ouvert : la porte part sur sa droite, la main gauche lâche la barre, tout le devant est nu.
    ouv = (A([-.42, -.24, z - .20]), (.10, -.99, 0), (-.99, -.10, .05))
    bal = (A([.40, -.18, z + .02]), (.35, -.80, .40), (.2, -.3, -1))
    out['Stagger'] = m.keyed(1.5, {
        'w': [(0, W), (.10, ouv), (.30, m.dw(ouv, (-.03, .03, -.03), (0, 6, -8))), (.55, m.dw(ouv, (0, 0, -.05), (0, -4, 4))), (.76, ouv, True), (1, W, True)],
        'lh': [(0, (1,)), (.07, (0,)), (.80, (0,), True), (.95, (1,), True), (1, (1,), True)],
        's': [(0, L), (.12, bal), (.34, m.dw(bal, (.05, .04, -.10))), (.60, m.dw(bal, (0, 0, -.14))), (.82, L), (1, L, True)],
        'hip': [(0, (0, 0, 0)), (.12, (-.03, .08, -.03)), (.32, (-.05, .10, -.05)), (.56, (.02, .07, -.06)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.12, (-7, 0, -16)), (.34, (-5, 4, -20)), (.60, (3, -4, -12)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.12, (-10, 0, -8)), (.34, (-4, 5, -9)), (.60, (7, -4, -5)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.12, (-14, 0, -12)), (.34, (-4, 6, -14)), (.60, (9, -4, -8)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.10, (16, 0, 10)), (.34, (-6, 8, 20)), (.60, (12, -8, 14)), (1, (0, 0, 0), True)],
        'foot_r': [(0, (0, 0, 0)), (.08, (-.02, .08, .05)), (.16, (-.03, .15, 0), True), (.78, (-.03, .15, 0), True), (.88, (-.01, .06, .04)), (.97, (0, 0, 0), True)]})
    # Mort, il lâche tout : la fonte tombe pour son compte, loin du corps.
    out['Death'] = lacher(S, m.death_back())
    out['Death_B'] = lacher(S, m.death_side(1.8, .030), -30, (-.10, -.05))
    out['Death_C'] = lacher(S, m.death_front(1.8, .050), -80, (-.42, .10))
    # Achevé : la porte retombe debout, il glisse à genoux contre elle et y reste appuyé.
    w0 = m.world(W)
    pl = lambda y, h, t=.10: (A([-MID, y, h]), (1, 0, 0), (0, -1, t))
    out['Executed'] = m.planted(2.1, {**m.knees(.05, .20, .44),
        'el_r': [(0, (-.75, .35, -.55)), (1, (-.80, .1, -.55))], 'el_l': [(0, (.75, .35, -.55)), (1, (.80, .1, -.55))],
        'w': [(0, w0), (.10, (w0[0] + A([0, .03, .05]), w0[1], w0[2])), (.26, pl(-.66, .68)), (.34, pl(-.66, .64), True), (.62, pl(-.68, .64, -.04)), (.80, pl(-.70, .64, -.08), True), (1, pl(-.70, .64, -.08), True)],
        'hipr': [(0, (0, 0, 0)), (.08, (-8, 0, 8)), (.24, (6, 0, 0)), (.44, (4, 0, 0)), (.70, (6, 3, 0)), (.82, (5, 3, 0), True), (1, (5, 3, 0), True)],
        'spine': [(0, (0, 0, 0)), (.08, (-14, 0, 8)), (.24, (8, 0, 0)), (.44, (4, 0, 0)), (.70, (12, 4, 0)), (.82, (11, 4, 0), True), (1, (11, 4, 0), True)],
        'chest': [(0, (0, 0, 0)), (.07, (-18, 0, 12)), (.24, (10, 0, 0)), (.44, (4, 0, 0)), (.70, (11, 6, -4)), (.82, (10, 6, -4), True), (1, (10, 6, -4), True)],
        'head': [(0, (0, 0, 0)), (.06, (12, 0, -6)), (.14, (-20, 6, 12)), (.32, (10, 0, 0)), (.45, (12, 0, 0)), (.56, (-10, 0, 0)), (.72, (10, 14, 10)), (.80, (7, 16, 10)), (.88, (9, 16, 10), True), (1, (9, 16, 10), True)]})
    out['Entrance'] = m.rally(3.6, .70, 2, None, None, 14, duty=.37, lift=.15, run=True, bob=.020, sway=.010, twist=5, lean=20, arm=.010, W=Wr, pitch=(-10, 46), drop=.055)
    return out
