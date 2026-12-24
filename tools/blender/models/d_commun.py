"""Socle des duellistes : os d'attache des armes, gants et canons des bras du joueur, poseur (sangle, manche, corde), gestes communs."""
import math
import numpy as np
from lib import geo, mats, mats2, body, face, bake
from lib.anim import Human
from lib.clips import Moves, write_all
from lib.rig import SIDES, basis, human, unit
from lib.sdf import Solid, coords, decimate
from lib.solve import about, ap, m2q, q2m, rx
from lib.talk import act
from models import fps_arms as bras

A = np.array
HX = bras.HX


def squelette(garde, **o):
    """garde : 'bouclier' (Z face, avant-bras le long de +X), 'arc' (corde vers +Z) ou 'poing' (Z phalanges, comme fps_arms).
    L'objet se pose donc sans rotation sur l'os shield_l, quel que soit le héros."""
    S = human(**o)
    for n, _ in SIDES:   # même écart poignet-manche que les gants
        f = S.j['f_' + n]
        S.j['grip_' + n] = S.j['wr_' + n] + f * HX
        w = S.b['weapon_' + n]
        w.head, w.tail = S.j['grip_' + n], S.j['grip_' + n] + (w.tail - w.head)
        w.M[:3, 3] = w.head
    w = S.b['weapon_l']
    f, y = w.rot[:, 0], w.rot[:, 1]
    x, z = {'bouclier': (-f, np.cross(-f, y)), 'arc': (np.cross(y, -f), -f), 'poing': (np.cross(y, f), f)}[garde]
    S.add('shield_l', 'hand_l', w.head, w.head + y * .1, .03, rot=np.stack([x, y, z], 1))
    return S


def matieres():
    """Les matières des bras à la première personne, à l'identique."""
    return dict(
        gant=mats.leather('gant', (.095, .048, .024), wear=.8, soot=.55, mud=0, edge=.0022, crack=.7, grain=.6, rough=.52),
        renfort=mats.leather('renfort', (.046, .027, .018), wear=1.0, soot=.45, mud=0, edge=.0022, crack=.6, grain=.6),
        fer=mats.iron('canon', (.15, .145, .14), rust=.30, wear=1.2, soot=.5, edge=.0025, rough=.42),
        laiton=mats.bronze('boucles', (.42, .25, .11), patina=.4, soot=.5, edge=.0012),
        laine=mats.cloth('manche', (.062, .020, .015), weave=300, soot=.45, mud=0, twill=False, var=.45))


def membres(k, S, m, peau, gros=1.0):
    """Gants à doigts coupés, renfort clouté, canon riveté et ses sangles : la version allégée de fps_arms."""
    for n, sg in (('r', 1), ('l', -1)):
        M, J = S.b['weapon_' + n].M, S.j
        X = lambda o: geo.xf(o, M)
        hb = ['forearm_' + n, 'hand_' + n]
        lo, hi = A([-.135, -.075, -.075]), A([.075, .085, .075])
        so = Solid(lo, hi, .0030)
        bras.hand_sdf(so, sg, 0)
        so.cone((-.044, 0, 0), (-.2, 0, 0), .06, .06, .002, op='sub')
        so.box((-.06, 0, 0), (.045, .045, .06), .01, .002, op='sub')
        sk = so.mesh('doigts')
        decimate(sk, 600)
        k.add(X(face.nude(sk)), peau, 'hand_' + n, den=1.3, keep=True)
        so = Solid(lo - .05, hi, .0032)
        bras.hand_sdf(so, sg, .0024, 4)
        so.cone((-.07, 0, 0), (-.155, 0, 0), .030, .036, .015, flat=((0, 0, 1), .9))
        gl = so.mesh('gant')
        body.folds(gl, .0011, 45, (1, 1, 1), 3, [(A([-.075, 0, 0]), (1, 0, 0), .020)], .0022)
        decimate(gl, 600)
        geo.axisuv(gl, (-.15, 0, 0), (0, 0, 0), .035)
        k.add(X(gl), m['gant'], hb, den=1.25, soft=.5, it=3, keep=True)
        for i, (P, r) in enumerate(bras.finger_paths(sg)):
            j = 3 if i < 4 else 2
            t = unit(P[j + 1] - P[j - 1])
            a = np.linspace(0, 2 * math.pi, 9, endpoint=False)
            e1 = unit(np.cross(t, A([0, 1, .1]))); e2 = np.cross(t, e1)
            c = P[j] + t * r[j] * .55
            k.add(X(geo.sweep('ourlet', [c + (e1 * math.cos(x) + e2 * math.sin(x)) * (r[j] + .0012) for x in a], .0019, 4, closed=True)), m['renfort'], 'hand_' + n)
        t, rows = body.bvh(gl), []
        for x in np.linspace(-.086, .004, 7):
            row = []
            for y in np.linspace(-1, 1, 7):
                yy = y * (.034 - .010 * max(0, (-x - .05) / .036)) + .001
                h = body.onto(t, (M @ A([x, yy, sg * .14, 1]))[:3], M[:3, :3] @ A([0, 0, -sg]), .0013)
                row.append(h[0] if h else (M @ A([x, yy, sg * .03, 1]))[:3])
            rows.append(row)
        rf = geo.outward(geo.grid('renfort', A(rows), thick=.0024))
        k.add(rf, m['renfort'], hb, den=1.2, it=2)
        t2 = body.bvh(rf)
        for x, y in [(-.002, y) for y in (-.026, -.009, .010, .028)] + [(-.080, -.017), (-.080, .019)]:
            h = body.onto(t2, (M @ A([x, y, sg * .14, 1]))[:3], M[:3, :3] @ A([0, 0, -sg]), -.0004)
            if h:
                k.add(moitie(geo.rivet(h[0], h[1], .0044 if x > -.01 else .0032, .7, 6)), m['laiton'], 'hand_' + n)
        el, wr = J['el_' + n], J['wr_' + n]
        L, d = np.linalg.norm(wr - el), unit(wr - el)
        Mf = geo.look(el, d, M[:3, 2] * sg)
        so = Solid(np.minimum(el, wr) - .11, np.maximum(el, wr) + .11, .0065)   # manche sous le canon : rien de creux quand le coude plie
        so.chain([(el + (J['sh_' + n] - el) * .16, .049 * gros), (el, .0515 * gros), (el + d * L * .35, .0465 * gros), (wr - d * .01, .031 * gros)], .02)
        mc = so.mesh('manche')
        body.folds(mc, .004, 20, (1, 1, 1), 7, [(el, d, .05)], .006)
        decimate(mc, 420)
        k.add(mc, m.get('manche', m['laine']), ['upperarm_' + n, 'forearm_' + n], soft=.5, it=4)
        rad = lambda s_: (.0610 - .0185 * s_ ** .9) * gros
        u0, u1 = .28 * L, L - .008
        for part, (a0, a1) in enumerate(((-100, 100), (108, 252))):
            rows = []
            for u in np.linspace(u0, u1, 8):
                s_ = (u - u0) / (u1 - u0)
                r = rad(s_) + .004 * abs(s_ * 2 - 1) ** 8
                th = np.radians(np.linspace(a0, a1, 15 if part == 0 else 9))
                rr = r + (.0035 * np.exp(-(np.degrees(th) / 9) ** 2) if part == 0 else 0)
                rows.append(np.stack([np.cos(th) * rr * 1.02, np.sin(th) * rr * .96, np.full(len(th), u)], 1))
            c = geo.xf(geo.outward(geo.grid('canon', A(rows), thick=.003)), Mf)
            k.add(c, m['fer'], 'forearm_' + n, den=1.1)
            tb = body.bvh(c)
            for u in (u0 + .016, L - .026):
                for ang in ((-86, -45, 45, 86) if part == 0 else (122, 238)):
                    dd = Mf[:3, :3] @ A([math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0])
                    h = body.onto(tb, el + d * u + dd * .2, -dd)
                    if h:
                        k.add(moitie(geo.rivet(h[0], h[1], .0045, .7, 6)), m['laiton'], 'forearm_' + n)
        for q in (.26, .66):
            u, r = u0 + (u1 - u0) * q, rad(q) + .0008
            th = np.linspace(0, 2 * math.pi, 22, endpoint=False)
            pts = [(Mf @ A([math.cos(a) * r * 1.02 + .003 * math.exp(-(min(a, 2 * math.pi - a) / .16) ** 2), math.sin(a) * r * .96, u, 1]))[:3] for a in th]
            o = A([(Mf @ A([math.cos(a), math.sin(a), 0, 0]))[:3] for a in th])
            k.add(geo.strap('sangle', pts + pts[:1], .017, .0028, np.concatenate([o, o[:1]])), m['renfort'], 'forearm_' + n)
            a, w = 1.25, .0115
            p = (Mf @ A([math.cos(a) * (r + .0042), math.sin(a) * (r + .0036), u, 1]))[:3]
            bk = geo.sweep('boucle', geo.smooth_path([(-w, 0, -w), (w, 0, -w), (w, 0, w), (-w, 0, w), (-w, 0, -w)], 9)[:-1], .0020, 4, up=(0, 1, 0), closed=True)
            B = np.eye(4); y = (Mf @ A([math.cos(a), math.sin(a), 0, 0]))[:3]
            B[:3, 1], B[:3, 2], B[:3, 0], B[:3, 3] = y, d, np.cross(y, d), p
            k.add(geo.xf(bk, B), m['laiton'], 'forearm_' + n)
        so = Solid(wr - .07, wr + .07, .0038)
        so.cone(wr - d * .030, wr - d * .002, .0385 * gros, .034, .004)
        so.cone(wr - d * .06, wr + d * .06, .029, .027, .002, op='sub')
        rv = so.mesh('revers')
        body.folds(rv, .003, 40, (1, 1, 1), 5)
        decimate(rv, 220)
        k.add(rv, m['laine'], hb, it=3)


def tete(k, F, peau, oeil, poil_, cils=None, sourcils=True):
    k.add(F.skin(4700), peau, F.bind(), it=1, den=3.0, keep=True, sharp=60)
    for n, e in F.lashes():
        k.add(e, cils or poil_, 'lid_' + n, den=.6, keep=True, it=0)
    for e in F.eyes():
        k.add(e, oeil, 'head', den=2.2, keep=True)
    if sourcils:
        k.add(F.brows(L=.0085, n=24, r=.00068), poil_, 'head', keep=True)


def coque(S, infl, z0, z1, g=1.0, belly=0.0, chest=1.0, ep=.014, vox=.007, tri=1700, trou=(.060, .100, .098), arete=0.0, sein=0.0, nom='cuirasse', pente=.0, col=0.0):
    """Plastron et dossière d'un seul tenant : enveloppe du buste, creuse, échancrée aux bras."""
    J, H = S.j, S.H
    lo, hi = A([-.30 * H * g, -.26 * H - belly, z0 - .06]), A([.30 * H * g, .22 * H, z1 + .10])

    def corps(e, arete=0):
        so = Solid(lo, hi, vox)
        body.torso(so, S, g, e, belly, chest)
        if sein:
            so.ell(J['chest'] * .5 + J['neck'] * .5 + A([0, -.060, -.03]), A([.105, .060, .085]) + sein + e - infl, .06)
        if col:
            so.cone(J['neck'], J['head'], .036 * H + col + e - infl, .034 * H + col + e - infl, .03)
        if arete:
            y = J['chest'][1] - .075 * H * g - infl - belly * .5
            so.cone((0, y + .012, z0), (0, y - arete, J['chest'][2] + .05 * H), .008, .014, .05)
        return so
    so, de = corps(infl, arete), corps(infl - ep)
    so.d = np.maximum(so.d, -de.d)
    so.cut((0, 0, z0), (0, 0, -1), .004)
    so.cut((0, J['neck'][1], z1), (0, pente, 1), .004)
    for n, sx in SIDES:
        so.ell(J['sh_' + n] + A([sx * .030, 0, -.010]) * H / 1.8, A(trou) * H / 1.8, .006, op='sub')
    ob = so.mesh(nom)
    decimate(ob, tri)
    geo.axisuv(ob, J['hips'], J['neck'], .12 * H)
    return ob


def pan_bind(S, z0):
    """Pan fendu : il quitte le bassin dès la hanche et suit franchement la cuisse, qui ne le traverse plus."""
    J, H = S.j, S.H

    def f(P):
        zk = J['kn_l'][2]
        t = np.clip((z0 - P[:, 2]) / (z0 - zk), 0, 1.3)
        g = 1 / (1 + np.exp(-P[:, 0] / (.016 * H)))
        leg = np.clip(t * 2.1, 0, .96)
        bas = np.clip((zk - P[:, 2]) / (.2 * H), 0, 1) * leg * .5
        return {'hips': 1 - leg, 'thigh_l': g * (leg - bas), 'thigh_r': (1 - g) * (leg - bas), 'shin_l': g * bas, 'shin_r': (1 - g) * bas}
    return f


def colletin(S, sous, r0=.094, r1=.180, col=.046, ep=.005, m=6, n=30):
    """Colletin : col montant, puis bavolet posé sur tout ce qu'il recouvre."""
    H, c, ts = S.H, S.j['neck'], [body.bvh(o) for o in sous]
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    rows = [np.stack([c[0] + np.sin(a) * r * .94, c[1] + .006 - np.cos(a) * r, np.full(n, c[2])], 1) for r in np.linspace(r0, r1, m)]
    for P in rows:
        for p in P:
            hs = [h[0][2] for h in (body.onto(t, (p[0], p[1], c[2] + .16), (0, 0, -1), 0) for t in ts) if h and h[0][2] < c[2] + .09]
            p[2] = max(hs + [c[2] - .075 * H]) + .009
    Z = A([P[:, 2] for P in rows])
    for _ in range(6):   # la tôle ne suit pas les plis
        Z[1:-1] = np.maximum(Z[1:-1], (Z[:-2] + Z[2:]) / 2)
        Z = np.maximum(Z, (np.roll(Z, 1, 1) + np.roll(Z, -1, 1)) / 2)
    Z[0] = Z[1] * .4 + Z[1].mean() * .6 + .010
    for P, z in zip(rows, Z):
        P[:, 2] = z
    haut = [np.stack([c[0] + np.sin(a) * r * .94, c[1] + .006 - np.cos(a) * r, rows[0][:, 2] + dz], 1) for r, dz in ((r0 + .004, col), (r0 - .003, col * .92), (r0 - .004, col * .45))]
    return geo.outward(geo.grid('colletin', A(haut + rows), True, ep))


def clous(ob, rays, r=.006, off=0.0):
    """Rivets d'armure, allégés de moitié."""
    return moitie(body.studs(ob, rays, r, 6, off))


def moitie(ob, k=.5):
    return decimate(ob, int(len(ob.data.polygons) * 2 * k)) if ob else ob


def flamme(p, n, s=1.0, ep=.006):
    """Langue de feu découpée : la marque de la garde des feux."""
    pl = [(0, -.040), (.018, -.030), (.026, -.010), (.020, .012), (.012, .004), (.012, .026), (.002, .052), (-.006, .022), (-.013, .034), (-.020, .010), (-.026, -.010), (-.018, -.030)]
    M = np.eye(4)
    y = -unit(n)
    z = unit(A([0, 0, 1.0]) - y * y[2])
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = np.cross(y, z), y, z, p
    return geo.xf(geo.plate('flamme', [(x * s, z_ * s) for x, z_ in pl], ep, .0014, 2), M)


def bottes(k, S, cuir, semelle, g=1.0, top=.24, tri=640):
    bt, so = body.boots(S, g, top=top, tri=tri)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, semelle, ['foot_' + n, 'toe_' + n], it=2)


def jambiere(S, n, z0, z1, r0, r1, arc=(-95, 95), ep=.004, rows=6, cols=13, bosse=.006):
    """Tôle cintrée sur l'avant du tibia, avec une arête."""
    J, H = S.j, S.H
    a, b = J['an_' + n], J['kn_' + n]
    P = []
    for q in np.linspace(0, 1, rows):
        z = (z0 + (z1 - z0) * q) * H
        c = a + (b - a) * ((z - a[2]) / (b[2] - a[2])) + A([0, .004, 0])
        th = np.radians(np.linspace(*arc, cols))
        r = r0 + (r1 - r0) * q + bosse * np.exp(-(np.degrees(th) / 12) ** 2) + .004 * abs(q * 2 - 1) ** 6
        P.append(np.stack([c[0] + np.sin(th) * r, c[1] - np.cos(th) * r, np.full(cols, z)], 1))
    return geo.outward(geo.grid('jambiere', A(P), thick=ep))


def genouillere(S, n, r=.066, ep=.005):
    c = S.j['kn_' + n] + A([0, -.004, .004])
    P = []
    for t in np.linspace(.04, 1.25, 6):
        th = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        P.append(np.stack([np.cos(th) * math.sin(t) * r, np.full(14, -.022 - math.cos(t) * r * .82), np.sin(th) * math.sin(t) * r * 1.12], 1) + c)
    return geo.outward(geo.grid('genouillere', A(P), True, ep))


# ---- poseur ----
class Corps(Human):
    """garde 'bouclier' : l'avant-bras reste dans la sangle ; `two` : main gauche sur le manche ; 'arc' : canal `corde` (0..1) et `tir` (0..1)."""
    sangle = A([.845, -.535])   # poignet -> coude, repère du bouclier (voir w_bouclier)
    pointes_l = ()
    mou = 0.0

    def __init__(s, S, garde=None, two=None):
        super().__init__(S, two)
        s.garde, s.ecart = garde, {}
        s.C = np.linalg.inv(S.b['weapon_l'].rot) @ S.b['shield_l'].rot
        if garde == 'arc':
            s.pointes_l = [(*(s.C @ A(q)), .012) for q in ((0, -.70, .15), (0, .70, .15), (0, 0, -.02))]
        if garde == 'bouclier':   # bords de l'écu, dans le repère de la main
            s.pointes_l = [(*(s.C @ A(q)), .01) for q in ((0, .37, .08), (0, -.42, .08), (-.27, .34, .06), (.27, .34, .06), (-.24, -.22, .06), (.24, -.22, .06), (0, 0, .18))]

    def __call__(s, c):
        c = s.settle(c)
        k, J, D = s.k, s.k.j, {}
        v = lambda n: float(np.atleast_1d(c.get(n, 0))[0])
        g = lambda n: c.get(n, (0, 0, 0))
        D['hips'] = about(J['hips'], rx(g('hipr')), g('hip'))
        D['spine'] = D['hips'] @ about(J['spine'], rx(g('spine')))
        D['chest'] = D['spine'] @ about(J['chest'], rx(g('chest')))
        D['neck'] = D['chest'] @ about(J['neck'], rx(A(g('head'), float) * .4))
        D['head'] = D['neck'] @ about(J['head'], rx(A(g('head'), float) * .6))
        for n, sx in ((('l', 1), ('r', -1)) if s.garde == 'arc' else (('r', -1), ('l', 1))):
            ch = 'w' if n == 'r' else 's'
            T = np.eye(4)
            T[:3, :3], T[:3, 3] = q2m(c[ch + 'q']), c[ch + 'p']
            T = D['chest'] @ T
            fr = v('lh') if n == 'l' and s.two is not None else v('corde') if n == 'r' and s.garde == 'arc' else 0
            if fr > 0:
                G = np.eye(4)
                if n == 'l':
                    W = D['hand_r'] @ k.b['weapon_r'].M
                    G[:3, :3], G[:3, 3] = W[:3, :3] @ s.two[1], W[:3, 3] + W[:3, 1] * (s.two[0] + v('slide'))
                else:
                    B = D['hand_l'] @ k.b['shield_l'].M
                    G[:3, :3] = np.stack([-B[:3, 2], B[:3, 1], np.cross(-B[:3, 2], B[:3, 1])], 1)
                    G[:3, 3] = ap(B, A([0, .045, .177 + .34 * v('tir')]))
                a, b = m2q(G), m2q(T)
                b = b if a @ b > 0 else -b
                T[:3, 3] = G[:3, 3] * fr + T[:3, 3] * (1 - fr)
                T[:3, :3] = q2m(a * fr + b * (1 - fr))
            s.floor(T, s.tips if n == 'r' else ())
            wb, el = k.b['weapon_' + n], g('el_' + n) if 'el_' + n in c else None
            if n == 'l' and s.garde == 'bouclier' and s.mou < 1:
                T = s.dans_la_sangle(D, T, wb)
                el = s.pole
            if n == 'l' and s.mou:
                s.floor(T, s.pointes_l)
            s.arm(D, n, sx, T @ np.linalg.inv(wb.M), el)
            if n == 'l' and fr >= 1:   # bras trop court : la main remonte le manche vers l'autre
                y, a, b = D['hand_r'][:3, :3] @ k.b['weapon_r'].rot[:, 1], 0.0, max(0.0, s.two[0] + v('slide') - .10)
                manque = lambda: np.linalg.norm(ap(D['hand_l'] @ wb.M, np.zeros(3)) - T[:3, 3]) > .003
                if manque():
                    T0 = T[:3, 3].copy()
                    for _ in range(9):
                        T[:3, 3] = T0 - y * (a + b) / 2
                        s.arm(D, n, sx, T @ np.linalg.inv(wb.M), el)
                        a, b = ((a + b) / 2, b) if manque() else (a, (a + b) / 2)
            s.ecart[n] = float(np.linalg.norm(ap(D['hand_' + n] @ wb.M, np.zeros(3)) - T[:3, 3])), fr
        for n, sx in (('l', 1), ('r', -1)):
            s.leg(D, n, sx, g('foot_' + n), g('fr_' + n), 0.0, c)
        for n, f in getattr(s, 'extra', {}).items():
            D[n] = f(D, c)
        return D

    def dans_la_sangle(s, D, T, wb):
        """Le bras décide : on tourne le bouclier autour de sa face pour que l'avant-bras passe dans la sangle."""
        J, C = s.k.j, D['chest']
        a, b = s.sangle
        R0 = T[:3, :3] @ s.C
        Zd, T = R0[:, 2].copy(), T.copy()
        s.pole = C[:3, :3].T @ (T[:3, 3] + R0 @ A([.317, -.148, 0]) - ap(C, J['sh_l']))
        for _ in range(6):
            s.arm(D, 'l', 1, T @ np.linalg.inv(wb.M), s.pole)
            F = unit(ap(D['forearm_l'], J['el_l']) - ap(D['forearm_l'], J['wr_l']))
            Z = unit(Zd - F * (Zd @ F))
            G = np.cross(Z, F)
            Rs = np.stack([a * F - b * G, b * F + a * G, Z], 1)
            T[:3, :3] = Rs @ s.C.T
        if s.mou:
            a, b = m2q(T), m2q(R0 @ s.C.T)
            T[:3, :3] = q2m(a * (1 - s.mou) + (b if a @ b > 0 else -b) * s.mou)
            s.pole = s.pole * (1 - s.mou) + A([.55, .45, -.75]) * s.mou
        return T


def ecu(p, face_, haut=(0, 0, 1)):
    """Bouclier (poing, face, haut) -> canal s (poing, pouce, phalanges)."""
    z = unit(face_)
    y = unit(A(haut, float) - z * (A(haut, float) @ z))
    return A(p, float), y, -np.cross(y, z)


class Gestes(Moves):
    """Ajoute au socle commun la garde, les coups et les saluts des duellistes. Repères du buste au repos, tout en mètres."""
    sur, kg = {}, 1.0   # canaux imposés au prochain geste ; ampleur du bras gauche quand il accuse un choc

    def keyed(s, dur, ks, loop=False, noise=0.0):
        ks, s.sur = {**ks, **s.sur}, {}
        return super().keyed(dur, ks, loop, noise)

    def dw(s, base, dp=(0, 0, 0), e=(0, 0, 0)):
        q = s.kg if base is s.S else 1.0
        return super().dw(base, A(dp, float) * q, A(e, float) * q)

    def couche(s):
        """Corps sur le dos, fin de death_back : arguments de `monde`."""
        J = s.p.k.j
        hu, hb = (math.degrees(math.atan2(-q[1], q[2])) for q in (J['neck'] - J['chest'], J['chest'] - J['hips']))
        return dict(hip=(.03, .23, .075 + s.cr - J['hips'][2] / s.H), hipr=(-84, 6, 12), spine=(-1 - hb, 3, 2), chest=(-6 - hu + hb, 3, 2), lk=0)

    def monde(s, pose, hip=(0, 0, 0), hipr=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), lk=1.0):
        """Pose de main donnée dans le repère du sol, ramenée dans celui du buste ainsi penché."""
        J = s.p.k.j
        l0, s.lean = s.lean, s.lean * lk
        c = s.base()
        s.lean = l0
        D = about(J['hips'], rx(c['hipr'] + A(hipr, float)), c['hip'] + A(hip, float) * s.H) @ about(J['spine'], rx(c['spine'] + A(spine, float))) @ about(J['chest'], rx(c['chest'] + A(chest, float)))
        I = np.linalg.inv(D)
        return ap(I, A(pose[0], float)), I[:3, :3] @ unit(pose[1]), I[:3, :3] @ unit(pose[2])

    def pas_chasses(s, out, v, T, **kw):
        """Pas de côté sautillés : les pieds se rapprochent sans jamais se croiser."""
        kw = dict(bob=.010, roll=1.0, nod=1.0, sway=.0, twist=0, lean=5, arm=.006, drop=.050, **kw)
        for n, w in (('Side_L', 'l'), ('Side_R', 'r')):
            out[n] = s.gait(v, T * .8, .33, .055, True, pitch=(0, 16), width=1.9, way=w, **kw)

    def lache(s, f, d, a=.24, b=.40):
        """Mort : le bras sort de la sangle entre a et b, puis repose."""
        P = s.p

        def g(t):
            P.mou = min(1, max(0, (t / d - a) / (b - a)))
            r = f(t)
            P.mou = 0
            return r
        return g

    def pose(s, T, w=None, l=None, corps=None, ks=None, blinks=(.6,), breath=.8, sway=.6, look=2.0):
        """Posture tenue, en boucle."""
        k = {c: [(0, v)] for c, v in (corps or {}).items()}
        if w is not None: k['w'] = [(0, w)]
        if l is not None: k['s'] = [(0, l)]
        k.update(ks or {})
        return act(s, T, k, blinks=blinks, breath=breath, sway=sway, look=look)

    def coup(s, dur, w0, act_, wi, mid, end, tw, fl, gauche, jeu=None, glisse=None, force=1.0, av=.05, el=None, tete=1.0, retour=None):
        """Coup en quatre temps : armé (w0), passage de la lame (act_), suite, retour en garde.
        tw : torsion du buste (armé, fin) ; fl : flexion (armé, fin), degrés. gauche : clés du canal s."""
        i, m, e = w0, w0 + act_ * .5, w0 + act_
        p, q = e + (1 - e) * .28, e + (1 - e) * .62
        t0, t1 = A(tw, float) * force
        f0, f1 = A(fl, float) * force
        over = s.dw(wi, *(jeu or ((0, .012, .008), (-3, 0, 0))))
        ks = {
            'w': [(0, s.W), (i * .62, wi), (i, over, True), (m, mid), (e, end), (p, s.dw(end, (0, .012, -.008))), (1, s.W, True)],
            'hip': [(0, (0, 0, 0)), (i, (-.012, .035, -.018)), (m, (.008, -av * .8, -.028)), (e, (.012, -av, -.036)), (p, (.010, -av * .9, -.032)), (1, (0, 0, 0), True)],
            'hipr': [(0, (0, 0, 0)), (i, (f0 * .15, 0, t0 * .30)), (m, (f1 * .1, 0, t1 * .18)), (e, (f1 * .2, 0, t1 * .30)), (q, (f1 * .1, 0, t1 * .16)), (1, (0, 0, 0), True)],
            'spine': [(0, (0, 0, 0)), (i, (f0 * .4, 0, t0 * .30)), (m, (f1 * .2, 0, t1 * .22)), (e, (f1 * .4, 0, t1 * .30)), (q, (f1 * .15, 0, t1 * .15)), (1, (0, 0, 0), True)],
            'chest': [(0, (0, 0, 0)), (i * .9, (f0 * .45, 0, t0 * .40)), (m, (f1 * .25, 0, t1 * .25)), (e, (f1 * .4, 0, t1 * .40)), (q, (f1 * .12, 0, t1 * .18)), (1, (0, 0, 0), True)],
            'head': [(0, (0, 0, 0)), (i, (-f0 * .8, 0, -t0 * .85 * tete)), (m, (-f1 * .5, 0, -t1 * .55 * tete)), (e, (-f1 * .75, 0, -t1 * .80 * tete)), (q, (-f1 * .3, 0, -t1 * .35 * tete)), (1, (0, 0, 0), True)],
            'fr_r': [(0, (0, 0, 0)), (i, (0, 0, 0)), (e, (24, 0, 6)), (p, (24, 0, 6)), (1, (0, 0, 0), True)],
            's': gauche, 'jaw': [(0, (0,)), (i, (1,)), (m, (9,)), (e, (6,)), (1, (0,))]}
        if retour:
            ks['w'].insert(-1, (q, retour))
        if glisse:
            ks['slide'] = [(0, (0,)), (i * .7, (glisse[0],)), (m, (glisse[1],)), (e, (glisse[2],)), (q, (glisse[2] * .5,)), (1, (0,), True)]
        if el:
            ks.update(el)
        return s.keyed(dur, ks)

    def esquive(s, dur, w, l):
        """Bond ras du sol, sans direction propre : le jeu déplace le corps."""
        return s.keyed(dur, {
            'w': [(0, s.W), (.35, w), (.7, w), (1, s.W, True)], 's': [(0, s.S), (.35, l), (.7, l), (1, s.S, True)],
            'hip': [(0, (0, 0, 0)), (.25, (0, 0, -.075)), (.55, (0, 0, -.055)), (.80, (0, 0, -.085)), (1, (0, 0, 0), True)],
            'spine': [(0, (0, 0, 0)), (.4, (9, 0, 0)), (.8, (10, 0, 0)), (1, (0, 0, 0), True)],
            'chest': [(0, (0, 0, 0)), (.4, (9, 0, 0)), (.8, (9, 0, 0)), (1, (0, 0, 0), True)],
            'head': [(0, (0, 0, 0)), (.4, (-15, 0, 0)), (.8, (-15, 0, 0)), (1, (0, 0, 0), True)],
            'foot_l': [(0, (0, 0, 0)), (.20, (0, 0, 0)), (.50, (.01, .02, .045)), (.78, (0, 0, 0), True), (1, (0, 0, 0))],
            'foot_r': [(0, (0, 0, 0)), (.20, (0, 0, 0)), (.50, (-.01, -.02, .045)), (.78, (0, 0, 0), True), (1, (0, 0, 0))],
            'fr_l': [(0, (0, 0, 0)), (.24, (24, 0, 0)), (.5, (16, 0, 0)), (.78, (0, 0, 0), True), (1, (0, 0, 0))],
            'fr_r': [(0, (0, 0, 0)), (.24, (28, 0, 0)), (.5, (18, 0, 0)), (.78, (0, 0, 0), True), (1, (0, 0, 0))]})

    def genou(s, dur, w, l, tete=(26, 6, 6), dos=(10, 0, 0), t=.42, extra=None):
        """Défaite : genou droit à terre, pied gauche à plat, tête basse ; tient la dernière image."""
        z, n = -.262, t
        return s.keyed(dur, {
            'hip': [(0, (0, 0, 0)), (n * .35, (0, .02, -.05)), (n * .75, (0, .02, -.17)), (n, (0, .02, z)), (n + .07, (0, .02, z + .008)), (n + .16, (0, .02, z), True), (1, (0, .02, z), True)],
            'hipr': [(0, (0, 0, 0)), (n, (6, 0, -8)), (1, (7, 0, -8), True)],
            'spine': [(0, (0, 0, 0)), (n * .8, A(dos) * .7), (n + .14, A(dos) * 1.0), (.8, A(dos) * .86), (1, A(dos), True)],
            'chest': [(0, (0, 0, 0)), (n * .8, A(dos) * .7), (n + .14, A(dos) * 1.1), (.8, A(dos) * .85), (1, A(dos), True)],
            'head': [(0, (0, 0, 0)), (n * .6, (4, 0, 0)), (n + .2, tete), (.82, A(tete) * .88), (1, tete, True)],
            'w': [(0, s.W)] + w, 's': [(0, s.S)] + l,
            'foot_l': [(0, (0, 0, 0)), (n * .3, (0, 0, 0), True), (n * .6, (0, -.05, .03)), (n * .85, (0, -.10, 0), True), (1, (0, -.10, 0), True)],
            'foot_r': [(0, (0, 0, 0)), (n * .25, (0, .0, 0), True), (n * .55, (0, .08, .03)), (n, (0, .165, 0), True), (1, (0, .165, 0), True)],
            'fr_l': [(0, (0, 0, 0)), (1, (0, 0, 0))],
            'fr_r': [(0, (0, 0, 0)), (n * .25, (6, 0, 0)), (n, (66, 0, 14), True), (1, (66, 0, 14), True)],
            'lid': [(0, (0,)), (n + .1, (.35,)), (.7, (.6,)), (.76, (1,)), (.82, (.55,)), (1, (.6,), True)], **(extra or {})})


def finir(k, S, clips, quality=74):
    bake.finish(k, lambda arm: write_all(arm, S, clips), quality=quality)
