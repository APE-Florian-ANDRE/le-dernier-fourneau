"""Le chien de Val-Tison : berger de montagne au poil épais, collier de cuir à grelot. Clips : repos, marche, galop, creuser, assis, couché."""
import math
import numpy as np
from lib import geo, mats, mats2, body
from lib.bake import Kit, finish
from lib.clips import step, write_all
from lib.rig import Skel, unit
from lib.sdf import Solid, decimate, push
from lib.solve import about, ap, limb, rx

A = np.array
tau = 2 * math.pi
BODY = ['hips', 'spine', 'chest', 'neck', 'head', 'tail1', 'tail2']


def skel():
    s = Skel()
    j = s.j
    s.H = 1.0
    j.update(hips=A([0, .26, .52]), spine=A([0, .08, .535]), chest=A([0, -.14, .53]), neck=A([0, -.28, .575]), head=A([0, -.41, .695]), nose=A([0, -.625, .650]), jaw=A([0, -.445, .660]))
    j['t1'], j['t2'], j['t3'] = A([0, .355, .545]), A([0, .50, .490]), A([0, .65, .455])
    s.add('hips', None, j['hips'], j['spine'], .12)
    s.add('spine', 'hips', j['spine'], j['chest'], .125)
    s.add('chest', 'spine', j['chest'], j['neck'], .14)
    s.add('neck', 'chest', j['neck'], j['head'], .085)
    s.add('head', 'neck', j['head'], j['nose'], .075)
    s.add('jaw', 'head', j['jaw'], A([0, -.60, .628]), .03)
    s.add('tail1', 'hips', j['t1'], j['t2'], .04)
    s.add('tail2', 'tail1', j['t2'], j['t3'], .04)
    for n, sx in (('l', 1), ('r', -1)):
        q = lambda x, y, z: A([sx * x, y, z])
        a = dict(sc=q(.050, -.16, .60), sh=q(.080, -.275, .43), el=q(.088, -.165, .325), wr=q(.086, -.200, .110), ba=q(.088, -.232, .028), ti=q(.089, -.285, .018))
        h = dict(hp=q(.070, .280, .47), kn=q(.092, .165, .310), hk=q(.086, .365, .160), ba=q(.088, .318, .028), ti=q(.089, .265, .018))
        j['A' + n], j['P' + n] = a, h
        s.add('scapula_' + n, 'chest', a['sc'], a['sh'], .070)
        s.add('upperarm_' + n, 'scapula_' + n, a['sh'], a['el'], .055)
        s.add('forearm_' + n, 'upperarm_' + n, a['el'], a['wr'], .038)
        s.add('paw_' + n, 'forearm_' + n, a['wr'], a['ti'], .034)
        s.add('thigh_' + n, 'hips', h['hp'], h['kn'], .075)
        s.add('shin_' + n, 'thigh_' + n, h['kn'], h['hk'], .042)
        s.add('foot_' + n, 'shin_' + n, h['hk'], h['ba'], .030)
        s.add('toe_' + n, 'foot_' + n, h['ba'], h['ti'], .030)
    return s


def flesh(S):
    j = S.j
    so = Solid((-.24, -.70, -.01), (.24, .76, .90), .0066)
    # corps bien fourni : le poil épais arrondit tout
    so.chain([(j['hips'] + A([0, .05, -.025]), .122), (j['spine'] + A([0, .02, -.03]), .132), (j['chest'] + A([0, .02, -.045]), .160), (A([0, -.235, .495]), .138)], .07)
    so.ell((0, -.05, .455), (.118, .19, .125), .06)
    # collerette et jabot
    so.chain([(A([0, -.215, .570]), .140), (A([0, -.315, .640]), .118), (j['head'] + A([0, .020, -.012]), .088)], .06)
    so.ell((0, -.330, .530), (.095, .075, .125), .06)
    # crâne large, stop, museau court et plein
    so.ell((0, -.430, .712), (.080, .088, .070), .03)
    so.chain([((0, -.485, .684), .055), ((0, -.560, .665), .040), ((0, -.612, .660), .031)], .03)
    for sx in (-1, 1):
        so.ell((sx * .048, -.425, .680), (.040, .062, .048), .03)      # joues
        so.ell((sx * .020, -.572, .648), (.019, .048, .022), .014)
        so.ell((sx * .033, -.500, .728), (.015, .015, .010), .012)
        so.ell((sx * .037, -.508, .708), (.011, .010, .010), .004, op='sub')
        # oreilles tombantes, plaquées contre la tête
        so.chain([(A([sx * .058, -.398, .764]), .026), (A([sx * .090, -.402, .770]), .027), (A([sx * .108, -.418, .728]), .029), (A([sx * .108, -.432, .682]), .015)], .010, flat=((1, 0, .45 * sx), .42))
    for n in 'lr':
        a, h = j['A' + n], j['P' + n]
        sx = 1 if n == 'l' else -1
        so.chain([(a['sc'] + A([0, 0, -.04]), .080), (a['sh'], .080), (a['el'], .058)], .05)
        so.chain([(a['el'], .056), (a['el'] * .5 + a['wr'] * .5 + A([0, .006, 0]), .045), (a['wr'], .036)], .02)
        so.chain([(a['wr'], .036), (a['ba'] + A([0, .002, .012]), .038)], .018)
        so.chain([(h['hp'], .104), (h['kn'] * .5 + h['hp'] * .5 + A([0, .02, 0]), .096), (h['kn'], .064)], .05)
        so.chain([(h['kn'], .062), (h['kn'] * .45 + h['hk'] * .55 + A([0, .012, 0]), .045), (h['hk'], .031)], .025)
        so.chain([(h['hk'], .031), (h['ba'] + A([0, .004, .016]), .032)], .015)
        for i in range(4):
            x = (i - 1.5) * .0195
            for q in (a, h):
                so.cone(q['ba'] + A([x * .7, 0, .010]), q['ti'] + A([x * 1.1, .008 * abs(i - 1.5), .007]), .0200, .0165, .008)
    # queue en panache
    so.chain([(j['t1'] + A([0, -.05, 0]), .046), (j['t1'] + A([0, .02, -.005]), .044), (j['t2'], .066), (j['t2'] * .4 + j['t3'] * .6, .056), (j['t3'] + A([0, .03, 0]), .010)], .03)
    so.cut((0, 0, .003), (0, 0, -1))
    ob = so.mesh('chair')

    def poil(P, N):
        """Mèches couchées vers l'arrière et vers le bas ; ras sur la tête et le bas des pattes."""
        face = np.clip((-.40 - P[:, 1]) / .06, 0, 1) * (P[:, 2] > .58)
        bas = np.clip((.26 - P[:, 2]) / .10, 0, 1)
        long = 1 - .85 * np.maximum(face, bas)
        q = P + .018 * np.stack([body.NZ(P, 9), body.NZ(P + 3, 9), body.NZ(P + 7, 9)], -1)
        m = body.NZ.ridge(q * A([1.3, .42, 1.0], np.float32), 34) - .3
        m2 = body.NZ.ridge(q * A([1.2, .50, .9], np.float32) + 5, 62) - .3
        return long * (.0105 * m + .0050 * m2) + .0015 * body.NZ(P, 45, 2)
    return push(ob, poil)


def pelage(name='pelage'):
    """Berger de montagne : dos brun sombre, ventre, pattes, joues et museau crème, passage fondu."""
    from lib.nodes import G
    g = G(name)
    q = g.warp(g.scale(g.P, (1, .28, 1)), .02, 14)
    s1, s2, n = g.noise(330, 3, .62, vec=q), g.noise(60, 4, .6, vec=q), g.noise(9, 4, .6)
    x, y, z = g.xyz(g.P)
    k = (z + (n - .5) * .16).step(.40, .50)                      # sombre en haut
    k = k * (1 - (y * -1 + (n - .5) * .05).step(.485, .53) * z.step(.715, .690))   # museau clair
    k = k * (1 - (y * -1).step(.27, .33) * z.step(.66, .60))       # plastron clair
    f = (s1 * .5 + s2 * .5).step(.32, .68)
    noir = g.mix((.026, .017, .012), (.135, .082, .048), f)
    creme = g.mix((.15, .105, .068), (.46, .37, .27), f)
    col = g.mulc(g.mix(creme, noir, k), g.grey(g.ao(.03) * .55 + .45))
    return g.finish(col, .82 + 0. * s1, 0.0, s1 * .0014 + s2 * .0040, bevel=0)


def build():
    S = skel()
    j = S.j
    k = Kit('a_chien', 1024, S)
    poil = pelage()
    noir = mats2.horn('truffe', (.016, .014, .013), soot=0, mud=0)
    cuir = mats.leather('collier', (.120, .036, .022), wear=.8, soot=.2, mud=.2, edge=.002)
    lait = mats.bronze('grelot', (.42, .25, .10), patina=.3, soot=.3, edge=.002)
    ob = flesh(S)
    decimate(ob, 8800)
    legs = [f'{b}_{n}' for n in 'lr' for b in ('scapula', 'upperarm', 'forearm', 'paw', 'thigh', 'shin', 'foot', 'toe')]
    names = BODY + legs
    body.dominant_uv(ob, S, names)

    def bw(P):
        W = S.weights(P, names, .30)
        for i, nm in enumerate(names):
            if nm[-2:] in ('_l', '_r'):
                W[:, i] *= np.clip((1 if nm.endswith('_l') else -1) * P[:, 0] / .025, 0, 1) * (.7 if nm.startswith('scapula') else 1)
            if nm in ('spine', 'chest', 'neck'):    # la tête et ses oreilles ne suivent pas le cou
                W[:, i] *= 1 - np.clip((-.37 - P[:, 1]) / .03, 0, 1) * (P[:, 2] > .655)
        return {nm: W[:, i] + 1e-9 for i, nm in enumerate(names)}
    k.add(ob, poil, bw, it=5, keep=True)
    so = Solid((-.05, -.63, .59), (.05, -.42, .69), .0042)
    so.chain([((0, -.45, .650), .028), ((0, -.53, .634), .024), ((0, -.592, .632), .017)], .01, flat=((0, 0, 1), .55))
    jw = so.mesh('machoire')
    decimate(jw, 220)
    k.add(jw, poil, 'jaw')
    nz = Solid((-.04, -.68, .62), (.04, -.60, .72), .0032)
    nz.ell((0, -.640, .674), (.019, .013, .014), 0)
    nz = nz.mesh('nez')
    decimate(nz, 130)
    k.add(nz, noir, 'head')
    for sx in (-1, 1):
        k.add(geo.rivet((sx * .0375, -.5095, .7085), (sx * .50, -.85, .15), .0105, .80, 10), noir, 'head', keep=True)
    t = body.bvh(ob)
    st = body.wrap_strap(ob, A([0, -.335, .628]), (0, .80, -.60), 0, 1, .026, .006, (0, 0, 0), 26, .004)
    k.add(st, cuir, ['neck', 'chest'], it=2)
    h = body.onto(t, (0, -.9, .53), (0, 1, .02), 0)
    if h:
        c = body.onto(body.bvh(st), (0, -.9, .30), unit(A([0, .60, .30])))
        c = (c or h)[0] + A([0, -.012, -.014])
        g = Solid(c - .04, c + .04, .003)
        g.ell(c, (.018, .018, .018), 0)
        g = g.mesh('grelot')
        decimate(g, 140)
        k.add(g, lait, 'neck')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


class Dog:
    """Pose : le corps suit l'échine, chaque patte va chercher son appui. f** : déplacement de l'appui, r** : sa rotation."""
    def __init__(s, S):
        s.S = S

    def base(s):
        c = {n: np.zeros(3) for n in ('hip', 'hipr', 'spine', 'chest', 'neck', 'head', 'tail', 'tail2', 'fA_l', 'fA_r', 'fP_l', 'fP_r', 'rA_l', 'rA_r', 'rP_l', 'rP_r')}
        c['jaw'] = A([0.])
        c['pA'], c['pP'] = A([.12, 1., 0]), A([.12, -1., .1])   # vers où pointent coudes et genoux
        return c

    def __call__(s, c):
        j = s.S.j
        D = {'hips': about(j['hips'], rx(c['hipr']), c['hip'])}
        for n, p in (('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')):
            D[n] = D[p] @ about(j[n], rx(c[n]))
        D['jaw'] = D['head'] @ about(j['jaw'], rx((float(c['jaw'][0]), 0, 0)))
        D['tail1'] = D['hips'] @ about(j['t1'], rx(c['tail']))
        D['tail2'] = D['tail1'] @ about(j['t2'], rx(c['tail2'] + c['tail'] * .7))
        for n, sx in (('l', 1), ('r', -1)):
            for L, up, lo, pw, q, keys, pole in (('A', 'upperarm_', 'forearm_', 'paw_', j['A' + n], ('sh', 'el', 'wr'), c['pA'] * A([sx, 1, 1])), ('P', 'thigh_', 'shin_', 'foot_', j['P' + n], ('hp', 'kn', 'hk'), c['pP'] * A([sx, 1, 1]))):
                p0, p1, p2 = (q[a] for a in keys)
                r, tr = c[f'r{L}_{n}'], c[f'f{L}_{n}']
                g = A([q['ba'][0], q['ba'][1] - (.045 if r[0] > 0 else 0), 0 if r[0] > 0 else .014])
                R = rx(r)
                W = np.eye(4); W[:3, :3] = R; W[:3, 3] = g + tr - R @ g
                tgt = ap(W, p2)
                par = D['chest'] if L == 'A' else D['hips']
                if L == 'A':
                    v = (tgt - ap(D['chest'], p0)) - (p2 - p0)
                    par = D['scapula_' + n] = par @ about(q['sc'], rx((float(np.clip(v[1] * 48, -20, 20)), 0, 0)))
                U, Lo, E = limb(par, p0, p1, p2, tgt, par[:3, :3] @ pole, .99)
                M = np.eye(4); M[:3, :3] = R; M[:3, 3] = E - R @ p2
                D[up + n], D[lo + n], D[pw + n] = U, Lo, M
                if L == 'P':
                    e = ap(M, q['ba'])
                    F = rx((min(float(r[0]) * .5, 24) if r[0] > 0 else 0, 0, 0))
                    T = np.eye(4); T[:3, :3] = F; T[:3, 3] = e - F @ q['ba']
                    D['toe_' + n] = T
        return D


def clips(S):
    B = Dog(S)

    def cyc(T, fn):
        def f(t):
            c = B.base()
            fn(c, t / T, t / T * tau)
            return B(c)
        return T, f, True
    puff = lambda a, n: math.sin(a * n)

    def idle(c, p, a):
        b = puff(a, 3)
        c['hip'] += A([.006 * math.sin(a), 0, -.012 - .002 * b])
        c['chest'] += A([.8 * b, 0, 1.5 * math.sin(a)])
        c['neck'] += A([-3 + 3 * math.sin(a + 1), 0, 10 * math.sin(a)])
        c['head'] += A([3 + 2 * math.sin(2 * a), 5 * math.sin(a + .7), 14 * math.sin(a - .4)])
        c['jaw'] = A([7 + 2 * puff(a, 12)])
        c['tail'] += A([-16, 0, 15 * puff(a, 7)])
        c['tail2'] += A([-14, 0, 9 * math.sin(7 * a - .8)])

    def walk(c, p, a):
        # Pas à quatre temps : postérieur, antérieur du même côté, puis l'autre côté.
        for key, o, li, pt in (('P_l', 0, .060, (-4, 34)), ('A_l', .75, .065, (-6, 26)), ('P_r', .5, .060, (-4, 34)), ('A_r', .25, .065, (-6, 26))):
            q, an = step((p + o) % 1, 1.1, .78, .62, li, *pt)
            c['f' + key] += q
            c['r' + key] += A([an, 0, 0.])
        c['hip'] += A([.007 * math.sin(a), 0, -.020 + .005 * math.sin(2 * a)])
        c['hipr'] += A([.9 * math.sin(2 * a + 1), 2.2 * math.sin(a), 3.5 * math.cos(a)])
        c['spine'] += A([0, -1.1 * math.sin(a), -3 * math.cos(a)])
        c['chest'] += A([.8 * math.sin(2 * a), -2.2 * math.sin(a + .5), -3 * math.cos(a - .3)])
        c['neck'] += A([9 + 2.5 * math.sin(2 * a + .6), 0, 2 * math.cos(a)])
        c['head'] += A([-4 - 2 * math.sin(2 * a + .4), 0, 2 * math.sin(a)])
        c['jaw'] = A([5 + 1.5 * math.sin(2 * a)])
        c['tail'] += A([-18 + 2 * math.sin(2 * a), 0, 10 * math.sin(a - .6)])
        c['tail2'] += A([-12, 0, 8 * math.sin(a - 1.4)])

    def sit(c, p, a):
        b = puff(a, 3)
        c['hip'] += A([0, -.085, -.305 + .002 * b])
        c['hipr'] += A([-39, 0, 0.])
        c['chest'] += A([.9 * b, 0, 0])
        c['neck'] += A([15 + 2 * math.sin(a), 0, 9 * math.sin(a)])
        c['head'] += A([22 + 2 * math.sin(2 * a), 7 * math.sin(a + .9), 15 * math.sin(a - .4)])
        c['jaw'] = A([8 + 2 * puff(a, 12)])
        for n, sx in (('l', 1), ('r', -1)):
            c['fP_' + n] += A([sx * .045, -.250, 0])
            c['rP_' + n] += A([-66, 0, 0.])
        c['tail'] += A([42, 0, 12 * puff(a, 5)])
        c['tail2'] += A([10, 0, 8 * math.sin(5 * a - .8)])

    def lie(c, p, a):
        b = puff(a, 2)
        c['hip'] += A([.02, 0, -.312 + .003 * b])
        c['hipr'] += A([0, 9, 0.])
        c['chest'] += A([.8 * b, -5, 0])
        c['pA'], c['pP'] = A([.9, .35, -.25]), A([.7, -1., .6])
        lv = .5 - .5 * math.cos(a)  # relève la tête, écoute, la repose
        c['neck'] += A([50 - 26 * lv ** 3, 0, 6 + 8 * math.sin(a) * lv])
        c['head'] += A([-38 + 20 * lv ** 3, 0, 5 + 16 * math.sin(2 * a) * lv])
        for n, sx in (('l', 1), ('r', -1)):
            c['fA_' + n] += A([sx * .012, -.265 - .02 * sx, 0])
            c['rA_' + n] += A([-64, 0, 0.])
            c['fP_' + n] += A([sx * .055, -.165, 0])
            c['rP_' + n] += A([-68, 0, 0.])
        c['tail'] += A([14, 0, 26 + 3 * math.sin(a)])
        c['tail2'] += A([-2, 0, 24])
    def run(c, p, a):
        # Petit galop : les deux postérieurs l'un après l'autre, puis les antérieurs, puis un temps en l'air.
        for key, o, li, pt in (('P_l', 0, .10, (-8, 40)), ('P_r', .88, .10, (-8, 40)), ('A_l', .56, .10, (-8, 34)), ('A_r', .44, .11, (-8, 34))):
            q, an = step((p + o) % 1, 4.2, .42, .21, li, *pt)
            c['f' + key] += q
            c['r' + key] += A([an, 0, 0.])
        # Le dos se tend quand les pattes s'ouvrent, se ramasse quand elles se croisent.
        g = math.cos(a - .55)
        c['hip'] += A([0, 0, -.030 + .022 * math.sin(a - 1.9)])
        c['hipr'] += A([-7 * g, 0, 1.2 * math.sin(a)])
        c['spine'] += A([6 * g, 0, 0.])
        c['chest'] += A([5 * g, 0, -1.2 * math.sin(a)])
        c['neck'] += A([17 - 5 * g, 0, 0.])
        c['head'] += A([-11 + 1.5 * g, 0, 0.])
        c['jaw'] = A([13 + 2 * math.sin(a)])
        c['tail'] += A([12 + 8 * math.sin(a - .8), 0, 4 * math.sin(a)])
        c['tail2'] += A([-8 + 8 * math.sin(a - 1.6), 0, 4 * math.sin(a - .8)])

    def dig(c, p, a):
        # Croupe haute, nez au trou ; chaque patte ramène la neige sous le ventre.
        c['hip'] += A([.006 * math.sin(a), .01, -.030])
        c['hipr'] += A([13 + .8 * math.sin(2 * a), 0, 1.5 * math.sin(a)])
        c['chest'] += A([5, 0, 1.5 * math.sin(a)])
        c['neck'] += A([34 + 2 * math.sin(2 * a), 0, 3 * math.sin(a)])
        c['head'] += A([8 + 2 * math.sin(2 * a + 1), 0, 4 * math.sin(a)])
        c['jaw'] = A([4.])
        for n, o in (('l', 0), ('r', math.pi)):
            b = a + o
            c['fA_' + n] += A([0, -.055 - .085 * math.cos(b), .050 * max(0., math.sin(b))])
            c['rA_' + n] += A([14 - 20 * math.cos(b), 0, 0.])
        c['tail'] += A([14, 0, 16 * math.sin(a)])
        c['tail2'] += A([10, 0, 10 * math.sin(a - .8)])
    return {'Idle': cyc(6.0, idle), 'Walk': cyc(.78, walk), 'Run': cyc(.42, run), 'Dig': cyc(.44, dig), 'Sit': cyc(6.0, sit), 'Lie': cyc(8.0, lie)}
