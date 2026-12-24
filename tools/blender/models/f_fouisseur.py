"""Le Fouisseur : bête de galerie aveugle et presque nue, peau plissée, museau en étoile, griffes en pelle, échine cuirassée de plaques osseuses, œillères de fonte rivées, gorge ardente."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Channels
from lib.bake import Kit, finish
from lib.clips import step, write_all
from lib.rig import Skel, unit, basis
from lib.sdf import Solid, decimate, push, coords, normals
from lib.solve import about, ap, limb, rx, swing

A = np.array
F = 'f'  # suffixes : avant_l, avant_r, arriere_l, arriere_r


def skel():
    s = Skel()
    j = s.j
    s.H = 1.0
    j.update(hips=A([0, .44, .60]), spine=A([0, .16, .66]), chest=A([0, -.14, .68]), neck=A([0, -.40, .66]), head=A([0, -.62, .60]), nose=A([0, -1.00, .47]))
    j['jaw'] = A([0, -.66, .53])
    j['t1'], j['t2'], j['t3'] = A([0, .62, .60]), A([0, .78, .50]), A([0, .92, .36])
    s.add('hips', None, j['hips'], j['hips'] + A([0, -.2, 0]), .22)
    s.add('spine', 'hips', j['spine'], j['chest'], .24)
    s.add('chest', 'spine', j['chest'], j['neck'], .26)
    s.add('neck', 'chest', j['neck'], j['head'], .17)
    s.add('head', 'neck', j['head'], j['nose'], .12)
    s.add('jaw', 'head', j['jaw'], A([0, -.93, .42]), .05)
    s.add('tail1', 'hips', j['t1'], j['t2'], .05)
    s.add('tail2', 'tail1', j['t2'], j['t3'], .03)
    for n, sx in (('l', 1), ('r', -1)):
        q = lambda x, y, z: A([sx * x, y, z])
        a = dict(sc=q(.11, -.20, .80), sh=q(.225, -.33, .55), el=q(.275, -.15, .34), wr=q(.285, -.27, .105), ba=q(.295, -.36, .03), ti=q(.30, -.47, .02))
        h = dict(hp=q(.145, .46, .54), kn=q(.225, .27, .36), hk=q(.205, .52, .17), ba=q(.215, .45, .03), ti=q(.22, .34, .02))
        j['A' + n], j['P' + n] = a, h
        s.add('scapula_' + n, 'chest', a['sc'], a['sh'], .13)
        s.add('upperarm_' + n, 'scapula_' + n, a['sh'], a['el'], .10)
        s.add('forearm_' + n, 'upperarm_' + n, a['el'], a['wr'], .070)
        s.add('paw_' + n, 'forearm_' + n, a['wr'], a['ti'], .065)
        s.add('thigh_' + n, 'hips', h['hp'], h['kn'], .12)
        s.add('shin_' + n, 'thigh_' + n, h['kn'], h['hk'], .055)
        s.add('foot_' + n, 'shin_' + n, h['hk'], h['ba'], .040)
        s.add('toe_' + n, 'foot_' + n, h['ba'], h['ti'], .040)
    return s


def flesh(S):
    j = S.j
    so = Solid((-.50, -1.10, -.01), (.50, 1.0, 1.06), .0125)
    so.chain([(j['hips'] + A([0, .06, -.01]), .185), (j['spine'] + A([0, .02, -.02]), .205), (j['chest'] + A([0, 0, -.02]), .245), (j['neck'] + A([0, .05, -.01]), .205), (j['neck'] + A([0, -.06, -.01]), .165)], .08)
    so.ell((0, -.17, .82), (.17, .22, .13), .08)                       # garrot
    so.ell((0, .02, .50), (.19, .30, .13), .08)                         # panse
    so.chain([(j['neck'] + A([0, -.02, 0]), .165), (j['head'] + A([0, .02, 0]), .135), (A([0, -.74, .565]), .105), (A([0, -.88, .515]), .066), (A([0, -.985, .485]), .047)], .04)
    so.ell((0, -1.005, .487), (.046, .030, .036), .02)
    for sx in (-1, 1):
        so.ell((sx * .072, -.70, .600), (.050, .085, .055), .04)        # pommettes
        so.ell((sx * .050, -.87, .478), (.036, .070, .030), .02)       # babines
        so.ell((sx * .018, -1.030, .494), (.009, .014, .010), .004, op='sub')
        so.cone((sx * .115, -.585, .665), (sx * .150, -.555, .705), .030, .012, .02)  # moignons d'oreilles
    so.box((0, -.86, .435), (.044, .17, .022), .012, .012, rot=geo.R('X', 17), op='sub')
    for n in 'lr':
        a, h = j['A' + n], j['P' + n]
        sx = 1 if n == 'l' else -1
        so.chain([(a['sc'] * .8 + A([0, -.03, .10]), .13), (a['sh'], .135), (a['el'], .088)], .06)
        so.chain([(a['el'] + A([0, .02, .01]), .085), (a['el'] * .55 + a['wr'] * .45 + A([sx * .012, 0, 0]), .078), (a['wr'], .058)], .04)
        so.chain([(a['wr'], .060), (a['ba'] + A([0, -.01, .025]), .062)], .03, flat=((0, 0, 1), .8))
        so.chain([(h['hp'], .135), (h['kn'] * .6 + h['hp'] * .4, .102), (h['kn'], .068)], .06)
        so.chain([(h['kn'], .078), (h['kn'] * .5 + h['hk'] * .5 + A([0, .015, 0]), .056), (h['hk'], .037)], .03)
        so.chain([(h['hk'], .038), (h['ba'] + A([0, 0, .012]), .038), (h['ti'] + A([0, .01, .012]), .034)], .025)
        for i in range(4):
            x = (i - 1.5) * .034
            so.cone(a['ba'] + A([x * .8, .0, .012]), a['ti'] + A([x * 1.15, .015, .012]), .026, .021, .012)
            so.cone(h['ba'] + A([x * .55, -.03, .008]), h['ti'] + A([x * .7, -.005, .004]), .019, .015, .008)
    so.chain([(j['t1'] + A([0, -.06, -.01]), .075), (j['t1'], .050), (j['t2'], .030), (j['t3'], .010)], .04)
    # côtes saillantes et sillons musculaires
    for i in range(6):
        y = -.02 + i * .062
        for sx in (-1, 1):
            so.chain([(A([sx * .10, y - .02, .845 - i * .006]), .012), (A([sx * (.222 - i * .006), y, .68]), .017), (A([sx * .17, y - .05, .47]), .010)], .03)
    so.cut((0, 0, .004), (0, 0, -1))
    ob = so.mesh('chair')
    push(ob, lambda P, N: .006 * body.NZ(P * A([1, .5, 1], np.float32), 9, 3) + .004 * body.NZ.ridge(P * A([1.4, .5, 1], np.float32), 9))
    return ob


def fur_uv(ob, S):
    return body.dominant_uv(ob, S, ['spine', 'chest', 'neck', 'head', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r'])


def claw(p, d, L, r, up=(0, 0, 1), curl=.35):
    d = unit(d)
    up = A(up, float)
    t = np.linspace(0, 1, 7)
    P = [A(p) + d * L * k + up * (L * curl * (.35 * k - k ** 2)) for k in t]
    ob = geo.sweep('griffe', P, r * (1 - t ** 1.6 * .95), 7, (.62, 1.0), up=up)
    return geo.axisuv(ob, p, A(p) + d * L, r)


BODY = ['hips', 'spine', 'chest', 'neck', 'head', 'tail1', 'tail2']


def build():
    S = skel()
    j = S.j
    k = Kit('f_fouisseur', 1024, S, 17500)
    poil = mats2.fur('pelage', (.060, .046, .036), (.255, .148, .115), mange=2.1, mud=.6)
    crin = mats2.fur('crin', (.060, .046, .036), mange=0, mud=.2)
    os_ = mats2.wax('os', (.40, .33, .24), soot=.75)
    feu = sourd.lueur(scale=.8)
    etoile = mats2.skin('etoile', (.52, .20, .17), age=.5, dirt=.2, red=1.0)
    corne = mats2.horn('corne', (.21, .155, .105), soot=.35, mud=.5)
    dent = mats2.horn('dent', (.42, .34, .22), soot=.35, mud=0)
    gueule = mats2.skin('gueule', (.30, .10, .085), age=.7, dirt=.35, red=1.0, blood=.25)
    fonte = mats.iron('fonte', (.12, .112, .106), rust=.55, wear=1.3, soot=.4, edge=.005)
    cuir = mats.leather('harnais', (.055, .032, .020), wear=.9, soot=.45, mud=.6, edge=.005)
    ob = flesh(S)
    # le crâne et le corps suivent la chaîne vertébrale, chaque patte la sienne
    decimate(ob, 8200)
    fur_uv(ob, S)
    names = BODY + [f'{b}_{n}' for n in 'lr' for b in ('scapula', 'upperarm', 'forearm', 'paw', 'thigh', 'shin', 'foot', 'toe')]

    def bw(P):
        W = S.weights(P, names, .30)
        for i, nm in enumerate(names):  # pas de croisement gauche/droite ni avant/arrière
            if nm.endswith('_l'):
                W[:, i] *= np.clip(P[:, 0] / .05, 0, 1)
            elif nm.endswith('_r'):
                W[:, i] *= np.clip(-P[:, 0] / .05, 0, 1)
            if nm.startswith('scapula'):
                W[:, i] *= .8
        return {nm: W[:, i] + 1e-9 for i, nm in enumerate(names)}
    k.add(ob, poil, bw, it=5, keep=True)
    t = body.bvh(ob)
    # mâchoire inférieure, dents, langue
    so = Solid((-.12, -1.02, .36), (.12, -.58, .60), .006)
    so.chain([((0, -.66, .505), .048), ((0, -.80, .455), .040), ((0, -.93, .432), .026)], .02, flat=((0, 0, 1), .62))
    jw = so.mesh('machoire')
    decimate(jw, 420)
    for nm in ('lips', 'brow', 'beard', 'socket', 'blush'):
        geo.attr(jw, nm, np.zeros(len(jw.data.vertices)))
    k.add(jw, gueule, 'jaw')
    lg = geo.sweep('langue', geo.smooth_path([(0, -.68, .515), (.004, -.80, .488), (.010, -.92, .470)], 7), [.026, .028, .028, .026, .022, .016, .004], 8, (.35, 1), up=(0, 0, 1))
    k.add(lg, gueule, 'jaw')
    for sx in (-1, 1):
        for i, (y, L) in enumerate(((-.955, .050), (-.915, .030), (-.880, .024), (-.84, .026), (-.80, .022))):
            x = sx * (.022 + .012 * min(i, 2))
            k.add(claw((x, y, .478 - .010 * (i == 0) - (i > 1) * .004 + i * .004), (sx * .10, -.15, -1), L, .0075, up=(0, 1, 0), curl=.2), dent, 'head')
            k.add(claw((x * .82, y + .022, .446 + i * .008), (sx * .1, -.1, 1), L * .9, .0070, up=(0, 1, 0), curl=.2), dent, 'jaw')
    # museau en étoile : couronne de tentacules charnus autour des naseaux
    T_ = []
    for i in range(14):
        a = (i + .5) / 14 * 2 * math.pi
        d = A([math.sin(a), 0, math.cos(a)])
        L = .062 + .018 * math.sin(i * 2.4) + .016 * abs(math.sin(a))
        p = A([0, -1.018, .487]) + d * .026
        T_.append(geo.sweep('tentacule', geo.smooth_path([p + A([0, .020, 0]), p + d * L * .5 + A([0, -.026, 0]), p + d * L + A([0, -.020 + .012 * (i % 2), 0])], 6), [.0105, .0115, .0105, .0095, .0075, .003], 6))
    k.add(geo.join(T_, 'etoile'), etoile, 'head', keep=True)
    # gorge ardente, visible quand la gueule s'ouvre
    k.add(geo.sweep('gorge', [(0, -.60, .520), (0, -.72, .498), (0, -.82, .474)], [.050, .046, .026], 10, (1.0, .55), up=(0, 0, 1)), feu, 'head', keep=True)
    # plaques osseuses imbriquées sur l'échine
    for i, y in enumerate(np.linspace(-.27, .46, 9)):
        w = (.105, .140, .160, .160, .145, .125, .105, .085, .065)[i]
        rows = []
        for q, (l_, up_) in enumerate(((-.055, .004), (0, .020), (.055, .040), (.100, .064))):
            row = []
            for an in np.linspace(-1, 1, 11):
                an_ = an * w / .24 * 57 * (1 - .22 * q / 3)
                d = A([math.sin(math.radians(an_)), 0, math.cos(math.radians(an_))])
                o = A([0, y + l_ + .020 * an * an, .62])
                h = body.onto(t, o + d * .6, -d, .006)
                row.append((h[0] if h else o + d * .25) + d * up_ * (1.15 - .5 * abs(an)))
            rows.append(row)
        k.add(geo.outward(geo.grid('plaque', A(rows), thick=.016)), os_, ['hips', 'spine', 'chest', 'neck'], it=2, keep=True)
    # griffes
    for n, sx in (('l', 1), ('r', -1)):
        a, h = j['A' + n], j['P' + n]
        for i in range(4):
            x = (i - 1.5) * .034
            L = (.165, .215, .225, .175)[i if sx > 0 else 3 - i]
            k.add(claw(a['ti'] + A([x * 1.2, .010, .024]), (x * 2.4 + sx * .05, -1, -.02), L, .0165, curl=.30), corne, 'paw_' + n, den=1.2)
            k.add(claw(h['ti'] + A([x * .72, -.006, .014]), (x * 1.5, -1, .02), .060, .0095, curl=.35), corne, 'toe_' + n)
        k.add(claw(a['wr'] + A([-sx * .050, -.03, -.01]), (-sx * .3, -1, -.45), .085, .012, curl=.3), corne, 'paw_' + n)
    # œillères : plaque de fonte coulée sur les orbites, quatre tirefonds
    rows = []
    for y in np.linspace(-.585, -.815, 10):
        row = []
        for an in np.linspace(-72, 72, 17):
            d = A([math.sin(math.radians(an)), 0, math.cos(math.radians(an))])
            o = A([0, y, .60 - (-.585 - y) * .28])
            kk = body.onto(t, o + d * .4, -d, .010)
            e = .008 * (abs(an) > 66 or y in (-.585, -.815))
            row.append(kk[0] + kk[1] * -e if kk else o + d * .13)
        rows.append(row)
    pl = geo.outward(geo.grid('oeillere', A(rows), thick=.013))
    k.add(pl, fonte, 'head', den=1.4, keep=True)
    tp = body.bvh(pl)
    for sx in (-1, 1):
        for an, y in ((52, -.625), (56, -.775), (18, -.61), (14, -.79)):
            d = A([sx * math.sin(math.radians(an)), 0, math.cos(math.radians(an))])
            o = A([0, y, .60 - (-.585 - y) * .28])
            h = body.onto(tp, o + d * .4, -d)
            if h:
                k.add(geo.rivet(h[0], h[1], .0145 if an > 30 else .009, .7, 7), fonte, 'head')
    # tôle soudée en arête, chaîne de naseau
    k.add(geo.box('arete', (0, -.70, .742), (.007, .105, .014), .003, 1, rot=geo.R('X', 16)), fonte, 'head')
    # harnais : collier, sangle ventrale, dossière, anneaux et bout de chaîne
    for c, ax, w, bd in ((j['spine'] + A([0, -.10, .0]), (0, 1, 0), .060, ['spine', 'chest']),):
        st = body.wrap_strap(ob, c, ax, 0, 1, w, .010, (0, 0, 0), 36, .004)
        k.add(st, cuir, bd, it=3)
        ts = body.bvh(st)
        for an in (-60, 0, 60, 105, -105):
            d = A([math.sin(math.radians(an)), 0, math.cos(math.radians(an))])
            h = body.onto(ts, c + d * .6, -d)
            if h:
                k.add(geo.rivet(h[0], h[1], .013, k=7), fonte, bd[0] if w > .07 else 'spine')
    hs = body.onto(t, (.6, .06, .62), (-1, 0, 0), .016)[0]
    ch, _ = geo.chain([hs + A([0, 0, .02]), hs + A([.012, .02, -.10]), hs + A([.004, .06, -.22])], .058, .040, .0065, 7, 4)
    k.add(ch, fonte, 'spine')
    # crins : mèches raides du garrot à la croupe
    rg = np.random.default_rng(4)
    T = []
    for i in range(110):
        y = rg.uniform(-.52, .50)
        an = rg.choice((-1, 1)) * rg.uniform(30, 58 if y < 0 else 44)
        d = A([math.sin(math.radians(an)), 0, math.cos(math.radians(an))])
        h = body.onto(t, A([0, y, .62]) + d * .6, -d, -.008)
        if not h:
            continue
        L = rg.uniform(.05, .125) * (1.25 if -.35 < y < .1 else .85)
        dr = unit(h[1] * .55 + A([rg.normal(0, .15), .95, rg.normal(.1, .12)]))
        p = [h[0], h[0] + dr * L * .5 + h[1] * L * .10, h[0] + dr * L - A([0, 0, L * .10])]
        T.append(geo.sweep('crin', p, [.0115, .008, .0006], 4, (1, .45), cap=(False, False)))
    cr = geo.join(T, 'crins')
    k.add(cr, crin, ['hips', 'spine', 'chest', 'neck', 'scapula_l', 'scapula_r'], it=0, keep=True)
    finish(k, lambda arm: write_all(arm, S, clips(S)))


class Beast:
    def __init__(s, S):
        s.S = S

    def base(s):
        z = A([0., 0, 0])
        c = {n: z.copy() for n in ('hip', 'hipr', 'spine', 'chest', 'neck', 'head', 'tail', 'fA_l', 'fA_r', 'fP_l', 'fP_r', 'rA_l', 'rA_r', 'rP_l', 'rP_r')}
        c.update(jaw=A([4.0]), mou=A([0.0]))
        return c

    def __call__(s, c):
        S, j = s.S, s.S.j
        D = {'hips': about(j['hips'], rx(c['hipr']), c['hip'])}
        D['spine'] = D['hips'] @ about(j['spine'], rx(c['spine']))
        D['chest'] = D['spine'] @ about(j['chest'], rx(c['chest']))
        up = 0.0
        for _ in range(8):  # butée de sol : l'encolure se relève tant que le museau ou la mâchoire touche terre
            D['neck'] = D['chest'] @ about(j['neck'], rx(c['neck'] - A([up * .7, 0, 0])))
            D['head'] = D['neck'] @ about(j['head'], rx(c['head'] - A([up * .3, 0, 0])))
            D['jaw'] = D['head'] @ about(j['jaw'], rx((float(c['jaw'][0]), 0, 0)))
            low = min(ap(D['head'], A([0, -1.0, .44]))[2], ap(D['jaw'], A([0, -.94, .41]))[2]) - .035
            if low >= 0 or c['mou'][0] > .5:
                break
            up += math.degrees(-low / .5) + .5
        D['tail1'] = D['hips'] @ about(j['t1'], rx(c['tail']))
        D['tail2'] = D['tail1'] @ about(j['t2'], rx(c['tail'] * 1.2))
        for n, sx in (('l', 1), ('r', -1)):
            a, h = j['A' + n], j['P' + n]
            for L, up, lo, pw, par, pts, pole, tr, rr in (
                    ('A', 'upperarm_', 'forearm_', 'paw_', 'scapula_', (a['sh'], a['el'], a['wr'], a['ba']), A([sx * .35, 1.0, -.1]), c['fA_' + n], c['rA_' + n]),
                    ('P', 'thigh_', 'shin_', 'foot_', 'hips', (h['hp'], h['kn'], h['hk'], h['ba']), A([sx * .25, -1.0, .15]), c['fP_' + n], c['rP_' + n])):
                p0, p1, p2, ba = pts
                Rf = rx((0, 0, rr[2])) @ rx((rr[0], rr[1], 0))
                gb = A([ba[0], ba[1] - (.27 if L == 'A' and rr[0] > 0 else 0), 0])  # l'avant déroule sur la pointe des griffes
                W = np.eye(4); W[:3, :3] = Rf; W[:3, 3] = gb + tr - Rf @ gb
                bodyf = D['chest'] if L == 'A' else D['hips']
                k = float(c['mou'][0])
                if k > 0:
                    Bm = bodyf @ about(p0, np.eye(3)) @ W
                    W[:3, 3] = W[:3, 3] * (1 - k) + Bm[:3, 3] * k
                    from lib.solve import m2q, q2m
                    qa, qb = m2q(W), m2q(Bm)
                    qb = qb if qa @ qb > 0 else -qb
                    W[:3, :3] = q2m(qa * (1 - k) + qb * k)
                tgt = ap(W, p2)
                if L == 'A':
                    sh0 = ap(D['chest'], p0)
                    v = (tgt - sh0) - (p2 - p0)
                    ang = np.clip(v[1] * 42, -24, 24)
                    D[par + n] = D['chest'] @ about(a['sc'], rx((ang, 0, 0)))
                    par_ = D[par + n]
                else:
                    par_ = D['hips']
                U, Lo, E = limb(par_, p0, p1, p2, tgt, bodyf[:3, :3] @ pole, .99)
                D[up + n], D[lo + n] = U, Lo
                M = np.eye(4); M[:3, :3] = W[:3, :3]; M[:3, 3] = E - W[:3, :3] @ p2
                D[pw + n] = M
                if L == 'P':
                    fl = rx((0, 0, rr[2])) @ rx((min(rr[0], 0) if tr[2] < .03 else rr[0] * .7, 0, 0))
                    fl = fl if k < .5 else W[:3, :3]
                    q = ap(M, ba)
                    T = np.eye(4); T[:3, :3] = fl; T[:3, 3] = q - fl @ ba
                    D['toe_' + n] = T
        return D


def clips(S):
    B = Beast(S)
    tau = 2 * math.pi

    def cyc(T, fn):
        def f(t):
            c = B.base()
            fn(c, t / T, t / T * tau)
            return B(c)
        return T, f, True

    def idle(c, p, a):
        b = math.sin(a * 2)
        c['hip'] += A([.012 * math.sin(a), 0, -.02 - .004 * b])
        c['hipr'] += A([.6 * b, 1.5 * math.sin(a), 0])
        c['chest'] += A([1.2 * b, -1.2 * math.sin(a), 2 * math.sin(a + .6)])
        sn = max(0, math.sin(a * 1 - .4)) ** 2
        c['neck'] += A([10 + 4 * math.sin(a + 1), 0, 13 * math.sin(a)])
        c['head'] += A([8 + 2.4 * math.sin(a * 9) * sn, 7 * math.sin(a + .7), 12 * math.sin(a - .4)])
        c['jaw'] = A([6 + 4 * (.5 + .5 * math.sin(a * 2 - .5))])
        c['tail'] += A([4 * b, 0, 16 * math.sin(a * 2 + .5)])

    def gait(v, T, duty, ph, lift, bound, bob, low, neck, stride_y=0.0, way='f', laps=1, over=None):
        """way : f avant, b à reculons, l / r de côté. over(c, k) : geste posé sur laps foulées, k de 0 à 1."""
        side = {'l': 1, 'r': -1}.get(way, 0)

        def fn(c, p, a):
            if way == 'b':
                p, a = 1 - p, tau - a
            for key, o, li, pt in (('P_l', ph[0], lift, (-6, 42)), ('A_l', ph[1], lift * 1.1, (-12, 20)), ('P_r', ph[2], lift, (-6, 42)), ('A_r', ph[3], lift * 1.1, (-12, 20))):
                q, an = step((p + o) % 1, v, T, duty, li, *pt)
                if side:
                    q, an = A([-q[1] * side, 0, q[2]]), 0
                c['f' + key] += q + A([0, stride_y * (1 if key[0] == 'A' else -1), 0])
                c['r' + key] += A([an, 0, 0.])
            if bound:
                s = math.sin(a + bound)
                c['hip'] += A([0, 0, low + bob * math.sin(a + bound + .9)])
                c['hipr'] += A([-10 * s, 0, 0.])
                c['spine'] += A([9 * s, 0, 0.]); c['chest'] += A([10 * s, 0, 0.])
                c['neck'] += A([neck - 9 * s, 0, 0.]); c['head'] += A([4 + 6 * math.sin(a + bound - .7), 0, 0.])
                c['tail'] += A([-14 + 14 * s, 0, 6 * math.sin(a)])
                c['jaw'] = A([9 + 5 * s])
            elif side:
                c['hip'] += A([.012 * math.sin(a), 0, low + bob * math.sin(2 * a)])
                c['hipr'] += A([1.2 * math.sin(2 * a), 2.5 * math.sin(a), -5 * side])
                c['chest'] += A([1.2 * math.sin(2 * a), -2.5 * math.sin(a + .5), 7 * side])
                c['neck'] += A([neck + 2 * math.sin(2 * a + .6), 0, 5 * side])
                c['head'] += A([6 + 2 * math.sin(2 * a), 3 * math.sin(a), 0])
                c['tail'] += A([0, 0, -10 * side + 6 * math.sin(a)])
            else:
                c['hip'] += A([.014 * math.sin(a), 0, low + bob * math.sin(2 * a)])
                c['hipr'] += A([1.5 * math.sin(2 * a + 1), 4 * math.sin(a), 6 * math.cos(a)])
                c['spine'] += A([0, -2 * math.sin(a), -5 * math.cos(a)]); c['chest'] += A([1.5 * math.sin(2 * a), -4 * math.sin(a + .5), -5 * math.cos(a - .3)])
                c['neck'] += A([neck + 3 * math.sin(2 * a + .6), 0, 5 * math.cos(a - .5)])
                c['head'] += A([6 + 2 * math.sin(2 * a), 3 * math.sin(a), 6 * math.sin(a)])
                c['tail'] += A([2 * math.sin(2 * a), 0, 14 * math.sin(a - .6)])
        if not over:
            return cyc(T, fn)

        def f(t):
            c = B.base()
            fn(c, (t / T) % 1, t / T * tau)
            over(c, t / T / laps)
            return B(c)
        return T * laps, f, False
    out = {'Idle': cyc(3.0, idle)}
    out['Walk'] = gait(1.8, .60, .60, (0, .75, .5, .25), .085, 0, .010, -.025, 9)
    run = (5.0, .40, .27, (0, .50, .90, .40), .14, 1.2, .026, -.008, 4)
    out['Run'] = gait(*run)
    out['Back'] = gait(1.5, .54, .62, (0, .75, .5, .25), .070, 0, .008, -.030, 2, way='b')
    out['Side_L'] = gait(1.4, .42, .62, (0, .5, .5, 0), .065, 0, .007, -.030, 6, way='l')
    out['Side_R'] = gait(1.4, .42, .62, (.5, 0, 0, .5), .065, 0, .007, -.030, 6, way='r')

    def bay(c, k):
        e = math.sin(math.pi * min(1, max(0, (k - .08) / .84))) ** .6 if .08 < k < .92 else 0
        c['chest'] += A([-12 * e, 0, 0.]); c['neck'] += A([-26 * e, 0, 7 * math.sin(k * tau * 2) * e])
        c['head'] += A([-10 * e, 9 * math.sin(k * tau * 3) * e, 0]); c['jaw'] = c['jaw'] + 30 * e
        c['tail'] += A([24 * e, 0, 0.])
    out['Entrance'] = gait(*run, laps=4, over=bay)

    def keyed(dur, ks, flip=False):
        """flip : même geste, gauche et droite échangées."""
        ks = {k: list(v) for k, v in ks.items()}
        if flip:
            swap = lambda k: k[:-1] + {'l': 'r', 'r': 'l'}[k[-1]] if k[-2:] in ('_l', '_r') else k
            sg = lambda k: A([-1, 1, 1]) if k == 'hip' or k[0] == 'f' else A([1, -1, -1])
            ks = {swap(k): [(q[0], q[1] if len(q[1]) == 1 else tuple(A(q[1]) * sg(k)), *q[2:]) for q in v] for k, v in ks.items()}
        C = Channels({k: [(q[0] * dur, *q[1:]) for q in v] for k, v in ks.items()})

        def f(t):
            c = B.base()
            idle(c, 0, 0)
            for k, v in C(t).items():
                c[k] = c[k] + v
            return B(c)
        return dur, f, False
    Z = (0, 0, 0)
    end = (1, Z, True)
    # Morsure : recul de la tête, claquement à mi-clip, secousse de la proie.
    out['Attack_A'] = keyed(1.1, {
        'hip': [(0, Z), (.34, (0, .13, -.05)), (.43, (0, .14, -.055), True), (.50, (0, -.17, -.01)), (.60, (0, -.19, -.02)), (.76, (0, -.10, -.01)), end],
        'hipr': [(0, Z), (.40, (-8, 0, 0)), (.50, (0, 0, 0)), end],
        'chest': [(0, Z), (.40, (-10, 0, -8)), (.50, (2, 0, 6)), (.62, (0, 0, -4)), end],
        'neck': [(0, Z), (.40, (-26, 0, -12)), (.50, (-8, 0, 4)), (.57, (-10, 0, 14)), (.64, (-10, 0, -14)), (.72, (-5, 0, 8)), end],
        'head': [(0, Z), (.40, (-14, 10, 0)), (.49, (0, 14, 0)), (.57, (-4, -16, 16)), (.64, (-4, 16, -16)), (.72, (0, -6, 6)), end],
        'jaw': [(0, (0,)), (.22, (12,)), (.42, (42,)), (.48, (44,)), (.505, (-7,)), (.72, (-6,)), (1, (0,), True)],
        'fA_l': [(0, Z), (.38, Z, True), (.44, (0, -.12, .12)), (.50, (0, -.26, 0), True), (.74, (0, -.26, 0), True), (.86, (0, -.12, .06)), (.96, Z, True)],
        'fA_r': [(0, Z), (.42, Z, True), (.50, (0, -.10, .08)), (.56, (0, -.18, 0), True), (.80, (0, -.18, 0), True), (.90, (0, -.08, .05)), (.99, Z, True)],
        'tail': [(0, Z), (.40, (-20, 0, 12)), (.52, (14, 0, -10)), end]})
    # Bond : ramassé bas, détente à mi-clip, vol tendu 0,34 s, réception griffes en avant.
    air = .5 + .34 / 1.6
    out['Attack_B'] = keyed(1.6, {
        'hip': [(0, Z), (.12, (0, .04, -.05)), (.34, (0, .15, -.12)), (.46, (0, .17, -.14), True), (.51, (0, -.06, .03)), (.60, (0, -.10, .06)), (air, (0, -.05, .02)), (air + .05, (0, -.02, -.10)), (.86, (0, 0, -.08)), end],
        'hipr': [(0, Z), (.34, (3, 0, 0)), (.46, (3, 0, 0)), (.51, (-18, 0, 0)), (.60, (-6, 0, 0)), (air, (4, 0, 0)), (air + .05, (3, 0, 0)), end],
        'spine': [(0, Z), (.40, (5, 0, 0)), (.52, (-10, 0, 0)), (.62, (-6, 0, 0)), (air + .04, (5, 0, 0)), end],
        'chest': [(0, Z), (.40, (2, 0, 0)), (.52, (-12, 0, 0)), (.62, (2, 0, 0)), (air + .04, (2, 0, 0)), end],
        'neck': [(0, Z), (.20, (6, 0, 6)), (.40, (-14, 0, 0)), (.52, (-8, 0, 0)), (.64, (8, 0, 0)), (air + .05, (-14, 0, 0)), end],
        'head': [(0, Z), (.24, (0, 8, 8)), (.40, (-12, 0, 0)), (.60, (-10, 0, 0)), (air, (8, 0, 0)), end],
        'jaw': [(0, (0,)), (.40, (14,)), (.52, (38,)), (.66, (42,)), (air + .01, (-6,)), (1, (0,), True)],
        'tail': [(0, Z), (.42, (-22, 0, 0)), (.55, (26, 0, 0)), (air, (-10, 0, 0)), end],
        'fA_l': [(0, Z), (.47, Z, True), (.53, (0, -.22, .30)), (.62, (.02, -.40, .32)), (air, (.02, -.32, .0), True), (.88, (.02, -.32, 0), True), (.94, (0, -.12, .05)), end],
        'fA_r': [(0, Z), (.46, Z, True), (.52, (0, -.20, .30)), (.62, (-.02, -.42, .32)), (air - .01, (-.02, -.30, .0), True), (.82, (-.02, -.30, 0), True), (.89, (0, -.12, .05)), (.96, Z, True)],
        'rA_l': [(0, Z), (.48, Z), (.55, (-30, 0, 0)), (air - .02, (-18, 0, 0)), (air + .02, Z), end], 'rA_r': [(0, Z), (.48, Z), (.55, (-30, 0, 0)), (air - .02, (-18, 0, 0)), (air + .02, Z), end],
        'fP_l': [(0, Z), (.505, Z, True), (.57, (0, .26, .20)), (.65, (0, .12, .24)), (air + .02, (0, -.06, 0), True), (.9, (0, -.06, 0), True), end],
        'fP_r': [(0, Z), (.505, Z, True), (.57, (0, .28, .18)), (.65, (0, .14, .22)), (air + .03, (0, -.02, 0), True), (.9, (0, -.02, 0), True), end],
        'rP_l': [(0, Z), (.47, (6, 0, 0)), (.51, (44, 0, 0)), (.57, (80, 0, 0)), (.66, (40, 0, 0)), (air + .02, Z), end], 'rP_r': [(0, Z), (.47, (6, 0, 0)), (.51, (44, 0, 0)), (.57, (80, 0, 0)), (.66, (40, 0, 0)), (air + .02, Z), end]})
    out['Hit'] = keyed(.45, {
        'hip': [(0, Z), (.2, (.03, .09, -.04)), (.6, (.01, .03, -.02)), end], 'hipr': [(0, Z), (.2, (-4, 6, 8)), end],
        'chest': [(0, Z), (.18, (-6, 8, 14)), (.55, (3, -2, -4)), end], 'neck': [(0, Z), (.16, (-16, 6, 26)), (.5, (8, 0, -8)), end],
        'head': [(0, Z), (.14, (12, -8, -14)), (.32, (-16, 12, 18)), (.65, (6, 0, -5)), end], 'jaw': [(0, (0,)), (.2, (30,)), (1, (0,), True)], 'tail': [(0, Z), (.3, (24, 0, -20)), end]})
    out['Stagger'] = keyed(1.4, {
        'hip': [(0, Z), (.12, (.05, .13, -.06)), (.30, (-.05, .10, -.16)), (.52, (.04, .06, -.13)), (.74, (-.01, .02, -.06)), end],
        'hipr': [(0, Z), (.14, (-6, 10, 12)), (.34, (4, -10, -6)), (.55, (3, 8, 5)), end],
        'chest': [(0, Z), (.12, (-10, 10, 18)), (.36, (2, -10, -10)), (.58, (2, 8, 8)), end],
        'neck': [(0, Z), (.10, (-24, 0, 26)), (.30, (-6, 0, -20)), (.52, (-4, 0, 16)), (.74, (2, 0, -8)), end],
        'head': [(0, Z), (.08, (14, 0, -10)), (.20, (-14, 14, 22)), (.38, (14, -22, -14)), (.52, (12, 22, 12)), (.66, (10, -14, -8)), end],
        'jaw': [(0, (0,)), (.15, (34,)), (.5, (18,)), (1, (0,), True)], 'tail': [(0, Z), (.2, (26, 0, 20)), (.5, (20, 0, -10)), end],
        'fA_l': [(0, Z), (.16, (.0, 0, 0), True), (.24, (.05, .06, .08)), (.32, (.08, .10, 0), True), (.72, (.08, .10, 0), True), (.82, (.03, .04, .05)), (.92, Z, True)],
        'fA_r': [(0, Z), (.06, (0, .04, .06)), (.15, (-.05, .14, 0), True), (.60, (-.05, .14, 0), True), (.70, (-.02, .05, .05)), (.80, Z, True)],
        'fP_r': [(0, Z), (.08, (0, .05, .04)), (.16, (-.03, .10, 0), True), (.66, (-.03, .10, 0), True), (.76, (0, .04, .04)), (.86, Z, True)]})
    # Mort : cabré bref, effondrement sur le flanc, dernière ruade.
    g = {'mou': [(0, (0,)), (.24, (0,)), (.48, (1,)), (1, (1,))]}
    for key, amp, lay in (('fA_l', 1, (.04, -.10, .10)), ('fA_r', .8, (.10, -.16, -.02)), ('fP_l', .9, (.04, -.14, .06)), ('fP_r', .7, (.10, .0, -.02))):
        l = A(lay)
        g[key] = [(0, Z), (.26, Z), (.50, tuple(l * .7)), (.62, tuple(l + A([0, -.10 * amp, 0]))), (.70, tuple(l + A([0, .06 * amp, 0]))), (.80, tuple(l + A([0, -.03 * amp, 0]))), (.92, tuple(l), True), (1, tuple(l), True)]
    dead = {
        'hip': [(0, Z), (.12, (0, .08, .02)), (.28, (-.05, .06, -.05)), (.44, (-.16, .04, -.20)), (.50, (-.18, .04, -.235)), (.56, (-.18, .04, -.22)), (.64, (-.18, .04, -.235), True), (1, (-.18, .04, -.24), True)],
        'hipr': [(0, Z), (.12, (-8, 0, 0)), (.28, (0, -26, 6)), (.46, (2, -82, 10)), (.52, (2, -90, 10)), (.58, (2, -86, 10)), (.66, (2, -88, 10), True), (1, (2, -88, 10), True)],
        'chest': [(0, Z), (.12, (-14, 0, 10)), (.30, (6, -10, -6)), (.52, (4, 0, -4)), (.66, (2, 0, -4)), (1, (2, 0, -4))],
        'neck': [(0, Z), (.12, (-26, 0, 14)), (.32, (-14, 0, 4)), (.50, (-10, 0, 14)), (.58, (-8, 0, 22)), (.70, (-10, 0, 17), True), (1, (-10, 0, 17), True)],
        'head': [(0, Z), (.12, (-10, 0, 0)), (.36, (0, 0, 4)), (.54, (-10, 0, 12)), (.70, (-8, 0, 8), True), (1, (-8, 0, 8), True)],
        'jaw': [(0, (0,)), (.14, (38,)), (.5, (12,)), (.6, (24,)), (.8, (16,)), (1, (18,), True)],
        'tail': [(0, Z), (.2, (24, 0, 0)), (.55, (-10, 0, -20)), (.75, (0, 0, -14)), (1, (0, 0, -14))], **g}
    out['Death'], out['Death_B'] = keyed(1.7, dead), keyed(1.7, dead, True)
    # Coup lourd : les pattes cèdent, la bête s'aplatit sur le ventre, menton au sol.
    sp = {}
    for n, sx in (('l', 1), ('r', -1)):
        sp['fA_' + n] = [(0, Z), (.14, Z, True), (.30, (sx * .16, -.12, .03)), (.42, (sx * .24, -.20, 0), True), (1, (sx * .24, -.20, 0), True)]
        sp['fP_' + n] = [(0, Z), (.18, Z, True), (.34, (sx * .14, .16, .03)), (.46, (sx * .20, .28, 0), True), (1, (sx * .20, .28, 0), True)]
        sp['rA_' + n] = [(0, Z), (.42, (0, 0, sx * 34), True), (1, (0, 0, sx * 34), True)]
        sp['rP_' + n] = [(0, Z), (.46, (46, 0, sx * 20), True), (1, (46, 0, sx * 20), True)]
    out['Death_C'] = keyed(1.6, {
        'hip': [(0, Z), (.09, (0, .02, -.08)), (.17, (0, .03, -.05)), (.36, (0, .04, -.30)), (.42, (0, .04, -.355)), (.48, (0, .04, -.335)), (.56, (0, .04, -.355), True), (1, (0, .04, -.355), True)],
        'hipr': [(0, Z), (.12, (5, 0, 0)), (.38, (-4, 3, 0)), (.56, (0, 3, 0), True), (1, (0, 3, 0), True)],
        'chest': [(0, Z), (.10, (12, 0, 5)), (.36, (3, -5, 0)), (.56, (1, -3, -3), True), (1, (1, -3, -3), True)],
        'neck': [(0, Z), (.09, (20, 0, 8)), (.22, (-20, 0, -4)), (.40, (4, 0, 4)), (.47, (-7, 0, 9)), (.58, (0, 0, 12), True), (1, (0, 0, 12), True)],
        'head': [(0, Z), (.09, (12, 0, 0)), (.22, (-16, 8, 0)), (.42, (-8, 0, 0)), (.50, (-16, 6, 0)), (.60, (-9, 12, 6), True), (1, (-9, 12, 6), True)],
        'jaw': [(0, (0,)), (.12, (36,)), (.42, (6,)), (.5, (16,)), (.7, (8,)), (1, (8,), True)],
        'tail': [(0, Z), (.12, (30, 0, 0)), (.42, (-6, 0, 10)), (.6, (6, 0, 16)), (1, (6, 0, 16), True)], **sp})
    # Achevé : cabré, il bascule sur le dos, griffes en l'air, et se referme.
    up = {'mou': [(0, (0,)), (.22, (0,)), (.40, (1,)), (1, (1,))]}
    for key, lay in (('fA_l', (.02, -.02, .10)), ('fA_r', (-.02, -.06, .06)), ('fP_l', (.03, .02, .10)), ('fP_r', (-.03, -.05, .13))):
        q = A(lay)
        up[key] = [(0, Z), (.24, Z), (.44, tuple(q + A([0, -.12, -.02]))), (.54, tuple(q + A([0, .10, .02]))), (.64, tuple(q + A([0, -.08, 0]))), (.74, tuple(q + A([0, .05, .02]))), (.92, tuple(q * 1.25), True), (1, tuple(q * 1.25), True)]
    out['Executed'] = keyed(1.8, {
        'hip': [(0, Z), (.12, (0, .08, -.05)), (.24, (.06, .05, .02)), (.38, (.12, .02, -.12)), (.48, (.16, .0, -.30)), (.54, (.16, 0, -.285)), (.62, (.16, 0, -.30), True), (1, (.16, 0, -.30), True)],
        'hipr': [(0, Z), (.12, (-10, 0, 0)), (.24, (-16, 40, 0)), (.38, (-6, 120, 4)), (.48, (0, 170, 6)), (.60, (0, 163, 6), True), (1, (0, 163, 6), True)],
        'chest': [(0, Z), (.12, (-18, 0, 6)), (.30, (-8, 10, 0)), (.50, (4, 4, 0)), (.64, (3, 5, 4), True), (1, (3, 5, 4), True)],
        'neck': [(0, Z), (.12, (-30, 0, 10)), (.30, (-14, 6, 0)), (.50, (-14, 0, 10)), (.60, (-6, 0, -8)), (.72, (-9, 0, 6)), (.84, (-8, 0, 10), True), (1, (-8, 0, 10), True)],
        'head': [(0, Z), (.12, (-14, 0, 0)), (.40, (-6, 0, 0)), (.54, (-12, 0, 10)), (.66, (-4, 0, -8)), (.84, (-6, 0, 8), True), (1, (-6, 0, 8), True)],
        'jaw': [(0, (0,)), (.12, (40,)), (.44, (18,)), (.56, (34,)), (.80, (14,)), (1, (16,), True)],
        'tail': [(0, Z), (.2, (30, 0, 0)), (.48, (-14, 0, 12)), (.7, (0, 0, -8)), (1, (0, 0, -8))], **up})
    return out
