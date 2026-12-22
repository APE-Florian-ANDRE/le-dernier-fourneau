"""Bras à la première personne : gants de cuir à doigts coupés, mitons de laine, canons d'avant-bras rivetés.
Repère : œil à l'origine, regard +Y Blender (= -Z three). Les poses reprennent src/player/poses.ts."""
import math
import numpy as np
from lib import geo, mats, mats2, body
from lib.anim import write_clip, Channels
from lib.bake import Kit, finish
from lib.body import FY
from lib.rig import Skel, basis, unit
from lib.sdf import Solid, decimate, Noise, coords, push
from lib.solve import about, ap, limb, axang, twist_of, wrap, swing, q2m, m2q

A = np.array
NZ = Noise(9)
GRIP = .0165
L1, L2 = .30, .275   # bras, avant-bras (coude -> poignet)
HX = .083            # poignet -> axe du manche


def b3(v):
    """three -> Blender."""
    return A([v[0], -v[2], v[1]], float)


def skeleton():
    """Repos : bras droits vers l'avant (+Y), manche vertical, pouce en haut."""
    s = Skel()
    s.H = 1.8
    s.add('root', None, (0, 0, 0), (0, .1, 0))
    for n, sx in (('l', -1), ('r', 1)):
        sh = A([sx * .24, -.10, -.30])
        el = sh + unit([sx * .10, .80, -.35]) * L1
        wr = el + unit([-sx * .12, 1.0, .12]) * L2
        f = unit([0, 1, 0])
        gp = wr + f * HX
        s.j.update({'sh_' + n: sh, 'el_' + n: el, 'wr_' + n: wr, 'gp_' + n: gp})
        s.add('upperarm_' + n, 'root', sh, el, .05)
        s.add('forearm_' + n, 'upperarm_' + n, el, wr, .04)
        s.add('hand_' + n, 'forearm_' + n, wr, gp, .035)
        up = A([0, 0, 1.0])
        # weapon_r : Y lame, X tranchant (phalanges). shield_l : Y haut, Z face (phalanges).
        rot = basis(up, f) if n == 'r' else np.stack([np.cross(up, f), up, f], 1)
        s.add('weapon_r' if n == 'r' else 'shield_l', 'hand_' + n, gp, gp + up * .1, .03, rot=rot)
        s.j['F_' + n] = np.block([[basis(up, f), gp[:, None]], [np.zeros((1, 3)), 1]])
    return s


def finger_paths(sg, r=GRIP):
    """Axes des phalanges, repère de prise (X phalanges, Y pouce, dos vers sg*Z)."""
    out = []
    for i, y in enumerate(FY):
        fr = (.0094, .0098, .0093, .0080)[i]
        Ld = (1.0, 1.07, 1.0, .86)[i]
        P, Rr = [(-.044, y * .62, sg * (r + .0175))], [.0120]
        for a, e in ((18, 1.42), (52, 1.32), (90, 1.27), (126, 1.10), (164, 1.05), (196, 1.0), (226, .99)):
            q = (r + fr) * e * (1 if a < 30 else Ld ** .5)
            P.append((q * math.sin(math.radians(a)), y * (1 + .04 * (a < 60)), sg * q * math.cos(math.radians(a))))
            Rr.append(fr * {18: 1.22, 52: 1.04, 90: 1.12, 126: .98, 164: 1.05, 196: .97, 226: .90}[a])
        out.append((A(P), A(Rr)))
    th = A([(-.050, .018, sg * .004), (-.030, .037, sg * -(r * .55 + .004)), (-.010, .047, sg * -(r + .010)), (.010, .046, sg * -(r + .0135)), (.027, .036, sg * -(r + .0115))])
    out.append((th, A([.0165, .0140, .0120, .0110, .0088])))
    return out


def hand_sdf(so, sg, th=0.0, upto=99, k=.004):
    F = finger_paths(sg)
    for i, (P, r) in enumerate(F):
        m = min(len(P), upto if i < 4 else max(3, upto - 1))
        so.chain([(P[j], r[j] + th) for j in range(m)], k)
    b = GRIP + .0165
    so.ell((-.034, .003, sg * b * .72), A([.040, .040, .0165]) + th, .012)
    so.ell((-.046, .020, sg * .003), A([.028, .019, .018]) + th, .012)
    so.ell((-.036, -.026, sg * .001), A([.030, .016, .0165]) + th, .012)
    so.cone((-.045, 0, sg * .009), (-HX - .035, 0, 0), .026 + th, .0235 + th, .02, flat=((0, 0, 1), .84))


def build():
    S = skeleton()
    k = Kit('fps_arms', 2048, S, 20000)
    peau = mats2.skin('peau', (.36, .215, .15), age=.55, dirt=.55, red=.8)
    ongle = mats2.horn('ongle', (.42, .29, .22), soot=.45, mud=0)
    gant = mats.leather('gant', (.095, .048, .024), wear=.8, soot=.55, mud=0, edge=.0022, crack=.7, grain=.6, rough=.52)
    gant2 = mats.leather('renfort', (.046, .027, .018), wear=1.0, soot=.45, mud=0, edge=.0022, crack=.6, grain=.6)
    fer = mats.iron('canon', (.15, .145, .14), rust=.30, wear=1.2, soot=.5, edge=.0025, rough=.42)
    lai = mats.bronze('boucles', (.42, .25, .11), patina=.4, soot=.5, edge=.0012)
    laine = mats.cloth('manche', (.062, .020, .015), weave=640, soot=.55, mud=0, twill=False, var=.45)
    fil = mats2.linen('couture', (.36, .29, .19), soot=.4, blood=0, mud=0, band=.004)
    for n, sg in (('r', 1), ('l', -1)):
        M = S.j['F_' + n]
        J = S.j
        X = lambda o: geo.xf(o, M)
        hb = ['forearm_' + n, 'hand_' + n]
        lo, hi = A([-.135, -.075, -.075]), A([.075, .085, .075])
        # doigts nus (peau) et leurs ongles
        so = Solid(lo, hi, .0021)
        hand_sdf(so, sg, 0)
        for i, (P, r) in enumerate(finger_paths(sg)[:4]):  # plis des articulations
            for j in (3, 5):
                t = unit(P[j + 1] - P[j - 1])
                for o in (-.0022, .0022):
                    c = P[j] * 1.0 + unit(P[j] * A([1, 0, 1])) * r[j] * 1.02 + t * o
                    so.cone(c + A([0, -.006, 0]), c + A([0, .006, 0]), .0007, .0007, .0012, op='sub')
        so.cone((-.044, 0, 0), (-.2, 0, 0), .06, .06, .002, op='sub')
        so.box((-.06, 0, 0), (.045, .045, .06), .01, .002, op='sub')
        sk = so.mesh('doigts')
        decimate(sk, 4200)
        for a_ in ('lips', 'brow', 'beard', 'socket'):
            geo.attr(sk, a_, np.zeros(len(sk.data.vertices)))
        P0 = coords(sk)
        bl = np.zeros(len(P0))
        for P, r in finger_paths(sg):
            for j in (3, 5, len(P) - 1):
                if j < len(P):
                    bl = np.maximum(bl, np.exp(-(np.linalg.norm(P0 - P[j], axis=1) / .010) ** 2))
        geo.attr(sk, 'blush', bl * .8)
        k.add(X(sk), peau, 'hand_' + n, den=1.5)
        for i, (P, r) in enumerate(finger_paths(sg)):
            t = unit(P[-1] - P[-2])
            up = unit(P[-1] * A([1, 0, 1])) if i < 4 else unit([.15, .55, -sg * .8])
            up = unit(up - t * (up @ t))
            c = P[-1] + t * r[-1] * .10 + up * r[-1] * .80
            B = np.eye(4); B[:3, 0], B[:3, 1], B[:3, 2], B[:3, 3] = np.cross(t, up), t, up, c
            u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(-1, 1, 8))
            w = r[-1] * .66
            g = np.stack([u * w * (1 - .12 * v ** 2 * (v < 0)), v * w * 1.05 + (1 - u ** 2) * w * .28 * (v > 0) * v, .0022 - (u * .9) ** 2 * w * .42 - (v ** 2) * .0006], -1)
            o = geo.outward(geo.grid('ongle', g, thick=.0009))
            geo.xf(o, B)
            k.add(X(o), ongle, 'hand_' + n, den=1.5)
        # gant à doigts coupés
        so = Solid(lo - .05, hi, .0023)
        hand_sdf(so, sg, .0024, 4)
        so.cone((-.07, 0, 0), (-.155, 0, 0), .030, .036, .015, flat=((0, 0, 1), .9))
        gl = so.mesh('gant')
        q = [(A([-.075, 0, 0]), (1, 0, 0), .020)]
        body.folds(gl, .0011, 45, (1, 1, 1), 3, q, .0022)
        decimate(gl, 3800)
        geo.axisuv(gl, (-.15, 0, 0), (0, 0, 0), .035)
        k.add(X(gl), gant, hb, den=1.25, soft=.5, it=6)
        for i, (P, r) in enumerate(finger_paths(sg)):  # ourlets des doigts et du pouce
            j = 3 if i < 4 else 2
            t = unit(P[j + 1] - P[j - 1])
            a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
            e1 = unit(np.cross(t, A([0, 1, .1]))); e2 = np.cross(t, e1)
            c = P[j] + t * r[j] * .55
            k.add(X(geo.sweep('ourlet', [c + (e1 * math.cos(x) + e2 * math.sin(x)) * (r[j] + .0012) for x in a], .0017, 6, closed=True)), gant2, 'hand_' + n)
        # renfort de cuir sur le dos de la main, clouté
        t = body.bvh(gl)
        inv = np.linalg.inv(M)
        rows = []
        for x in np.linspace(-.086, .004, 11):
            row = []
            for y in np.linspace(-1, 1, 12):
                yy = y * (.034 - .010 * max(0, (-x - .05) / .036)) + .001
                h = body.onto(t, (M @ A([x, yy, sg * .14, 1]))[:3], M[:3, :3] @ A([0, 0, -sg]), .0013)
                row.append(h[0] if h else (M @ A([x, yy, sg * .03, 1]))[:3])
            rows.append(row)
        rf = geo.outward(geo.grid('renfort', A(rows), thick=.0024))
        c0, cc = coords(rf).mean(0), None
        k.add(rf, gant2, hb, den=1.2, it=2)
        t2 = body.bvh(rf)
        pts = [(-.002, y) for y in (-.026, -.009, .010, .028)] + [(-.080, -.017), (-.080, .019), (-.042, -.027), (-.042, .029)]
        for x, y in pts:
            h = body.onto(t2, (M @ A([x, y, sg * .14, 1]))[:3], M[:3, :3] @ A([0, 0, -sg]), -.0004)
            if h:
                k.add(geo.rivet(h[0], h[1], .0044 if x > -.01 else .0030, .7, 10), lai, 'hand_' + n)
        # avant-bras : manche de laine puis canon d'acier à deux coques, sangles
        el, wr, sh = J['el_' + n], J['wr_' + n], J['sh_' + n]
        so = Solid(np.minimum(np.minimum(el, wr), sh) - .10, np.maximum(np.maximum(el, wr), sh) + .10, .0055)
        d = unit(wr - el)
        so.chain([(sh, .064), (sh * .4 + el * .6, .058), (el, .050), (el + d * .10, .0485), (wr - d * .035, .036)], .02)
        so.cone(wr - d * .036, wr + d * .1, .08, .08, .003, op='sub')
        sl = so.mesh('manche')
        body.folds(sl, .005, 13, (1, 1, 1), 2 + sg, [(el, d + unit(el - sh), .055)], .010)
        decimate(sl, 3000)
        geo.axisuv(sl, el, wr, .045)
        k.add(sl, laine, ['upperarm_' + n, 'forearm_' + n], den=.75, it=6)
        Mf = geo.look(el, d, (0, 0, 1))
        for part, (a0, a1) in enumerate(((-100, 100), (108, 252))):
            rows = []
            for u in np.linspace(.085, L2 - .010, 14):
                s_ = (u - .085) / (L2 - .095)
                r = .0565 - .0165 * s_ ** .9 + .004 * abs(s_ * 2 - 1) ** 8
                th = np.radians(np.linspace(a0, a1, 26 if part == 0 else 16))
                rr = r + (.0035 * np.exp(-(np.degrees(th) / 9) ** 2) if part == 0 else 0)
                rows.append(np.stack([np.cos(th) * rr * 1.02, np.sin(th) * rr * .96, np.full(len(th), u)], 1))
            c = geo.xf(geo.outward(geo.grid('canon', A(rows), thick=.0026)), Mf)
            k.add(c, fer, 'forearm_' + n, den=1.1)
            tb = body.bvh(c)
            for u in (.100, L2 - .026):
                for ang in ((-86, -45, 45, 86) if part == 0 else (122, 238)):
                    dd = Mf[:3, :3] @ A([math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0])
                    o = el + d * u
                    h = body.onto(tb, o + dd * .2, -dd)
                    if h:
                        k.add(geo.rivet(h[0], h[1], .0042, .7, 9), lai, 'forearm_' + n)
        for u in (.135, .205):
            th = np.linspace(0, 2 * math.pi, 34, endpoint=False)
            s_ = (u - .085) / (L2 - .095)
            r = .0565 - .0165 * s_ ** .9 + .0008
            pts = [(Mf @ A([math.cos(a) * r * 1.02 + .003 * math.exp(-(min(a, 2 * math.pi - a) / .16) ** 2), math.sin(a) * r * .96, u, 1]))[:3] for a in th]
            o = A([(Mf @ A([math.cos(a), math.sin(a), 0, 0]))[:3] for a in th])
            k.add(geo.strap('sangle', pts + pts[:1], .017, .0026, np.concatenate([o, o[:1]])), gant2, 'forearm_' + n)
            a = 1.25
            p = (Mf @ A([math.cos(a) * (r + .0042), math.sin(a) * (r + .0036), u, 1]))[:3]
            w = .0115
            bk = geo.sweep('boucle', geo.smooth_path([(-w, 0, -w), (w, 0, -w), (w, 0, w), (-w, 0, w), (-w, 0, -w)], 25)[:-1], .0018, 7, up=(0, 1, 0), closed=True)
            B = np.eye(4); y = (Mf @ A([math.cos(a), math.sin(a), 0, 0]))[:3]
            B[:3, 1], B[:3, 2], B[:3, 0], B[:3, 3] = y, d, np.cross(y, d), p
            k.add(geo.xf(bk, B), lai, 'forearm_' + n)
        # revers de laine au poignet
        so = Solid(wr - .07, wr + .07, .003)
        so.cone(wr - d * .030, wr - d * .002, .0375, .034, .004)
        so.cone(wr - d * .06, wr + d * .06, .029, .027, .002, op='sub')
        rv = so.mesh('revers')
        body.folds(rv, .003, 40, (1, 1, 1), 5)
        decimate(rv, 700)
        k.add(rv, laine, hb, it=3)
    finish(k, lambda arm: [write_clip(arm, S, *a) for a in clips(S)], quality=88)


# ---- animation ----
def blade(p, along, edge):
    return (b3(p), b3(along), b3(edge))


def facing(p, face, up):
    """Bouclier : face suivant +Z de l'os, haut suivant +Y ; renvoie (p, Y, X)."""
    z = unit(b3(face))
    y = b3(up)
    y = unit(y - z * (y @ z))
    return (b3(p), y, np.cross(y, z))


class Arms:
    def __init__(s, S):
        s.S = S
        s.r0 = np.linalg.inv(S.b['weapon_r'].M)
        s.l0 = np.linalg.inv(S.b['shield_l'].M)

    def __call__(s, c):
        J, D = s.S.j, {'root': np.eye(4)}
        for n, sx in (('r', 1), ('l', -1)):
            T = np.eye(4)
            ch = 'w' if n == 'r' else 's'
            T[:3, :3], T[:3, 3] = q2m(c[ch + 'q']), c[ch + 'p']
            H = T @ (s.r0 if n == 'r' else s.l0)
            a, b, w = J['sh_' + n], J['el_' + n], J['wr_' + n]
            tgt = ap(H, w)
            # l'épaule suit une partie du geste
            rest = J['wr_' + n]
            sh = np.clip((tgt - rest) * A([.42, .55, .45]), -.22, .30)
            P = about(a, np.eye(3), sh)
            pole = c.get('el_' + n, A([sx * .75, -.15, -.75]))
            U, F, E = limb(P, a, b, w, tgt, pole)
            ax = unit(w - b)
            tw = np.clip(wrap(twist_of(F[:3, :3].T @ H[:3, :3], ax)), -2.4, 2.4)
            Q = F[:3, :3] @ axang(ax, tw * .6)
            F2 = np.eye(4); F2[:3, :3] = Q; F2[:3, 3] = ap(F, b) - Q @ b
            M = np.eye(4); M[:3, :3] = H[:3, :3]; M[:3, 3] = E - H[:3, :3] @ w
            D['upperarm_' + n], D['forearm_' + n], D['hand_' + n] = U, F2, M
        return D


def clips(S):
    arms = Arms(S)
    # Poses de référence (repère three : x droite, y haut, -z devant).
    W0 = blade((.28, -.28, -.55), (-.26, .70, -.66), (-.40, -.50, -.70))
    S0 = facing((-.30, -.28, -.55), (-.40, .05, -.92), (.22, .97, .02))
    SW = lambda p, f=(-.62, .08, -.78), u=(.24, .96, .05): facing(p, f, u)
    out = []

    def keyed(name, dur, ks, loop=False):
        ks.setdefault('w', [(0, W0)])
        ks.setdefault('s', [(0, S0)])
        ch = Channels({c: [(k[0] * dur, *k[1:]) for k in v] for c, v in ks.items()}, dur if loop else None)
        out.append((name, dur, lambda t: arms(ch(t)), loop))

    def off(b, dp=(0, 0, 0), e=(0, 0, 0)):
        """Décalage (repère three) et rotation (degrés, axes three)."""
        r = [math.radians(v) for v in e]
        R_ = axang((1, 0, 0), r[0]) @ axang((0, 0, 1), r[1]) @ axang((0, -1, 0), r[2])
        return (b[0] + b3(dp), R_ @ b[1], R_ @ b[2])
    T = 3.0
    keyed('Idle', T, {
        'w': [(0, W0), (.25, off(W0, (.001, -.006, .002), (1.2, .5, .3))), (.5, off(W0, (-.002, -.001, 0), (.2, -.8, 0))), (.75, off(W0, (0, .006, -.002), (-1.4, -.3, -.4)))],
        's': [(0, S0), (.30, off(S0, (0, -.006, 0), (.8, -.4, .4))), (.55, off(S0, (.002, 0, .001), (0, .5, 0))), (.80, off(S0, (0, .006, 0), (-1, .3, -.4)))]}, True)
    # Course : l'arme et le bouclier pompent en opposition, deux foulées par boucle.
    Wr = blade((.31, -.33, -.50), (-.34, .84, -.38), (-.42, -.42, -.75))
    Sr = facing((-.33, -.33, -.50), (-.55, .10, -.83), (.30, .95, .08))
    keyed('Run', .64, {
        'w': [(0, off(Wr, (.012, .012, -.075), (-9, -4, 3))), (.25, off(Wr, (0, -.032, 0), (3, 0, 0))), (.5, off(Wr, (-.014, .006, .070), (9, 5, -4))), (.75, off(Wr, (0, -.026, 0), (2, 0, 0)))],
        's': [(0, off(Sr, (.012, .004, .065), (7, 4, 5))), (.25, off(Sr, (0, -.026, 0), (2, 0, 0))), (.5, off(Sr, (-.012, .014, -.070), (-8, -4, -4))), (.75, off(Sr, (0, -.032, 0), (3, 0, 0)))]}, True)
    # Coups : 0-.32 armé, .32-.62 tranchant, puis relâchement. Mêmes repères que CUTS dans poses.ts.
    back = SW((-.40, -.36, -.48))
    push_ = SW((-.36, -.32, -.60), (-.5, .05, -.86))
    s_cut = [(0, S0), (.30, push_), (.50, back), (.68, back), (1, S0, True)]

    def cut(name, wi, over, mid, end, follow, sh=None):
        keyed(name, .55, {'w': [(0, W0), (.20, wi), (.30, over, True), (.385, off(over, *follow[0])), (.47, mid), (.56, end), (.66, off(end, *follow[1]), True), (.80, off(end, *follow[2])), (1, W0, True)], 's': sh or s_cut})
    wL = blade((.44, -.13, -.50), (.70, .62, -.36), (-.60, .20, -.80))
    cut('Swing_Left', wL, off(wL, (.02, .015, .03), (3, -7, 0)), blade((.12, -.15, -.70), (.05, .14, -1), (-1, 0, 0)), blade((-.28, -.23, -.56), (-.86, -.10, -.50), (-.50, -.10, .85)),
        (((-.05, -.01, -.08), (0, 0, -22)), ((-.03, -.02, .04), (0, 6, 10)), ((.10, -.05, .03), (0, -14, -20))))
    wR = blade((-.20, -.10, -.55), (-.78, .54, -.40), (.60, .20, -.80))
    cut('Swing_Right', wR, off(wR, (-.025, .015, .03), (3, 7, 0)), blade((.06, -.14, -.70), (0, .12, -1), (1, 0, 0)), blade((.44, -.22, -.55), (.86, -.10, -.50), (.50, -.10, .85)),
        (((.05, -.01, -.08), (0, 0, 22)), ((.03, -.02, .04), (0, -6, -10)), ((-.04, -.04, .02), (0, 14, 20))),
        [(0, S0), (.24, SW((-.44, -.40, -.46))), (.60, SW((-.44, -.38, -.44))), (1, S0, True)])
    wD = blade((.20, .06, -.52), (.16, .94, .28), (0, .30, -1))
    cut('Swing_Down', wD, off(wD, (.005, .03, .04), (13, 0, 0)), blade((.10, -.04, -.70), (0, .32, -1), (0, -1, -.2)), blade((.03, -.32, -.60), (-.10, -.42, -.90), (0, -.90, .40)),
        (((-.03, .03, -.07), (-26, 0, 0)), ((0, -.03, .02), (-8, 0, 0)), ((.06, -.03, .03), (18, 0, 0))))
    wU = blade((.30, -.36, -.52), (.30, -.30, -.90), (0, 1, -.3))
    cut('Swing_Up', wU, off(wU, (.01, -.03, .05), (-9, 0, 0)), blade((.12, -.17, -.70), (0, .16, -1), (0, 1, .2)), blade((.03, .05, -.56), (-.20, .92, -.25), (0, .20, 1)),
        (((-.05, .02, -.08), (20, 0, 0)), ((0, .03, .03), (10, 0, 0)), ((.10, -.10, .02), (0, -8, 0))))
    tw = blade((.27, -.17, -.40), (-.12, .06, -1), (0, -1, 0))
    keyed('Thrust', .5, {
        'w': [(0, W0), (.22, tw), (.32, off(tw, (.01, .0, .05), (2, 0, 0)), True), (.47, blade((.10, -.13, -.76), (-.04, .07, -1), (0, -1, 0))), (.60, blade((.07, -.13, -.84), (-.02, .05, -1), (0, -1, 0)), True), (.70, blade((.08, -.135, -.80), (-.03, .07, -1), (0, -1, 0))), (1, W0, True)],
        's': [(0, S0), (.30, push_), (.56, SW((-.40, -.34, -.44))), (1, S0, True)]})
    # Garde : bouclier devant le buste, arme en travers, prête à sortir.
    Sb = facing((-.10, -.15, -.62), (-.08, .06, -1), (.04, 1, .02))
    Wb = blade((.30, -.22, -.48), (-.52, .80, -.30), (-.45, -.55, -.70))
    keyed('Block', 1.8, {'w': [(0, Wb), (.5, off(Wb, (0, -.005, .002), (1.2, 0, 0)))], 's': [(0, Sb), (.5, off(Sb, (0, -.004, .003), (.6, .4, 0)))]}, True)
    keyed('Parry', .35, {
        's': [(0, Sb), (.18, off(Sb, (-.02, .0, .05), (-4, 0, 4)), True), (.42, off(Sb, (-.10, .07, -.14), (8, 8, 26))), (.58, off(Sb, (-.12, .08, -.12), (9, 10, 30)), True), (1, S0, True)],
        'w': [(0, Wb), (.2, off(Wb, (.02, 0, .05), (4, 0, 0))), (.45, off(Wb, (.03, .08, -.05), (-10, -10, 0))), (1, W0, True)]})
    keyed('Stagger', .8, {
        'w': [(0, W0), (.12, off(W0, (.09, .10, .10), (24, -30, 10))), (.30, off(W0, (.12, -.10, .05), (-14, -34, 6))), (.52, off(W0, (.06, -.15, .02), (-20, -12, 0))), (.70, off(W0, (.03, -.07, .01), (-7, -5, 0))), (1, W0, True)],
        's': [(0, S0), (.10, off(S0, (-.10, .13, .10), (18, 24, 20))), (.30, off(S0, (-.12, -.05, .06), (-6, 26, 22))), (.55, off(S0, (-.05, -.14, .02), (-14, 8, 6))), (1, S0, True)]})
    # Arc : la main gauche suit BOW_AIM, corrigée de l'alignement calculé au repos par le jeu.
    fr = lambda v: np.stack([v[2], v[1], np.cross(v[2], v[1])], 1)
    BI, BA = facing((0, 0, 0), (.25, .10, .95), (.5, .85, -.1)), facing((0, 0, 0), (.03, 0, 1), (.3, 1, 0))
    Qa = fr(BA) @ fr(BI).T @ fr(S0)
    Sa = (b3((-.03, -.13, -.72)), Qa[:, 1], Qa[:, 0])
    Str = blade((.0, -.13, -.50), (0, .02, -1), (0, 1, 0))
    Full = blade((.075, -.135, -.24), (-.04, .0, -1), (0, 1, 0))
    grab = blade((.06, -.20, -.50), (-.05, .35, -.93), (0, .6, -.7))
    keyed('Bow_Draw', .72, {
        's': [(0, S0), (.28, off(Sa, (-.02, -.03, .06), (-3, 0, 0))), (.45, Sa), (.80, off(Sa, (0, .002, -.012))), (1, Sa, True)],
        'w': [(0, W0), (.20, grab), (.32, Str), (.80, off(Full, (0, 0, -.02))), (1, Full, True)],
        'el_r': [(0, (.75, -.15, -.75)), (.35, (.9, -.1, .1)), (1, (.95, -.1, .28))]})
    keyed('Bow_Release', .3, {
        's': [(0, Sa), (.14, off(Sa, (-.015, .012, -.05), (5, 3, 0))), (.42, off(Sa, (0, -.02, -.01), (-5, 0, 0))), (1, S0, True)],
        'w': [(0, Full), (.14, off(Full, (.05, .015, .07), (4, -8, -8))), (.40, off(Full, (.09, -.03, .06), (8, -14, -12))), (1, W0, True)],
        'el_r': [(0, (.95, -.1, .28)), (.4, (.9, -.1, 0)), (1, (.75, -.15, -.75))]})
    # Compétence : arme brandie haut, cri, retombée lourde (coup d'enclume à ~.42 s sur .9).
    up = blade((.17, .04, -.60), (-.12, .97, -.12), (0, -.10, -1))
    dn = blade((.06, -.38, -.62), (0, -.30, -.95), (0, -.95, .30))
    keyed('Skill', .9, {
        'w': [(0, W0), (.10, off(W0, (.0, -.05, .04), (-8, 0, 0))), (.30, up), (.42, off(up, (.0, .025, .02), (8, 0, 0)), True), (.52, dn), (.60, off(dn, (0, .018, .01), (4, 0, 0))), (.72, off(dn, (.02, .02, .02), (8, 0, 0))), (1, W0, True)],
        's': [(0, S0), (.12, off(S0, (0, -.05, .04))), (.32, off(S0, (-.08, .20, -.02), (14, 16, 14))), (.44, off(S0, (-.09, .22, -.01), (16, 18, 16)), True), (.56, off(S0, (-.04, -.08, .03), (-10, 6, 0))), (1, S0, True)]})
    return out
