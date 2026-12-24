"""Le Porte-enclume : colosse ventru au torse brûlé, enclume enchaînée en joug sur la nuque, tête enfoncée derrière une porte de four ardente, bloc de fonte au bout d'une chaîne."""
import math
import numpy as np
from lib import geo, mats, mats2, gear, body, rig, sourd
from lib.anim import Human
from lib.bake import Kit, finish
from lib.clips import Moves, write_all
from lib.sdf import Solid, decimate, push, coords
from lib.rig import unit, basis
from lib.solve import swing, rx, Track

A = np.array
N = 9            # os de chaîne
LC = 1.42        # longueur main -> anneau du bloc
HB = .17         # demi-hauteur du bloc


def mask():
    """Porte de four : cadre épais, vantail à charnières, trois barreaux horizontaux."""
    so = Solid((-.15, -.20, -.20), (.15, .16, .18), .0045)
    so.box((0, -.01, .0), (.094, .102, .128), .040, 0)
    so.box((0, -.090, -.005), (.080, .030, .100), .012, .006)
    so.box((0, -.118, -.005), (.060, .014, .078), .006, .002, op='sub')
    so.box((0, -.100, -.005), (.057, .014, .075), .006, .002)
    so.box((0, -.128, .100), (.070, .030, .010), .006, .006, rot=geo.R('X', 16))   # auvent
    so.box((0, .10, -.02), (.16, .10, .20), .02, .01, op='sub')
    so.ell((0, .010, -.01), (.082, .088, .118), .004, op='sub')
    for i in range(3):
        so.box((0, -.115, .034 - i * .036), (.046, .05, .0105), .003, .002, op='sub')
    for z in (.055, -.062):
        so.cone((.074, -.116, z - .016), (.074, -.116, z + .016), .0135, .0135, .003)
        so.box((.040, -.113, z), (.036, .007, .009), .003, .003)
    so.box((-.070, -.118, -.004), (.012, .012, .024), .004, .004)
    ob = so.mesh('masque')
    push(ob, lambda P, N_: .0018 * body.NZ(P, 24, 2))
    return decimate(ob, 1900)


def block():
    """Bloc de fonte brute, anneau en haut (origine), masse vers -Z."""
    so = Solid((-.26, -.24, -.46), (.26, .24, .04), .009)
    so.box((0, 0, -.06 - HB), (.185, .150, HB), .022, 0)
    so.box((0, 0, -.06 - HB), (.200, .165, .045), .014, .018)
    so.box((0, 0, -.075), (.080, .070, .040), .02, .03)
    for sx in (-1, 1):
        so.box((sx * .20, 0, -.13), (.05, .20, .022), .01, .02, rot=geo.R('Y', sx * 38), op='sub')
    ob = so.mesh('bloc')
    push(ob, lambda P, N_: .007 * body.NZ(P, 8, 3) - .010 * np.maximum(body.NZ(P + 3, 14, 2) - .45, 0) * 2)
    return decimate(ob, 1300)


def links(S):
    return [S.j['grip_r'] + A([0, -.10 - LC * (i / N), 0]) for i in range(N + 1)]


def skel():
    S = rig.human(H=2.68, shoulder=1.44, hunch=.50, girth=1.44, stance=1.20, arm=1.12, headk=.90, neck=.50, leg=.97)
    pts = links(S)
    for i in range(N):
        S.add(f'ch{i + 1}', None, pts[i], pts[i + 1], .03)
    S.add('bloc', None, pts[-1], pts[-1] + A([0, -.3, 0]), .1)
    return S


def build():
    S = skel()
    J, gp, pts = S.j, S.j['grip_r'], links(S)
    k = Kit('f_enclume', 1024, S, 18000)
    fonte = mats.iron('fonte', (.105, .10, .097), rust=.45, wear=1.2, soot=.5, edge=.006)
    masse = mats.iron('masse', (.115, .108, .104), rust=.55, wear=1.6, soot=.3, edge=.012, blood=.25)
    plaque = mats.iron('plaque', (.13, .12, .112), rust=.62, wear=1.2, soot=.45, edge=.006)
    chaine = mats.iron('chaine', (.17, .16, .15), rust=.5, wear=1.4, soot=.35, edge=.004, rough=.42)
    cuir = mats.leather('tablier', (.095, .046, .026), wear=.7, soot=.4, mud=.7, edge=.008, burn=1.0, blood=.35)
    cuir2 = mats.leather('sangles', (.072, .038, .022), wear=.9, soot=.4, mud=.3, edge=.006)
    toile = mats.cloth('toile', (.080, .070, .060), weave=95, soot=.6, mud=.4, blood=.15)
    chausses = mats.cloth('chausses', (.048, .043, .040), weave=100, soot=.4, mud=1.0)
    peau = mats2.skin('peau', (.235, .140, .105), age=.9, dirt=.9, red=.9, pallor=.16, scars=1.0)
    feu = sourd.lueur(scale=.6)
    bande = mats2.linen('bandes', (.25, .20, .14), soot=.7, blood=.4, band=.040)

    sh = sourd.chair(S, 1.10, .012, belly=.135, chest=1.08, to=.02, tri=3200, vox=.013)
    k.add(sh, peau, rig.UPPER, soft=.25, it=5, keep=True)
    k.add(body.trousers(S, 1.05, .022, tri=1500, amp=.013, seed=22, vox=.013), chausses, rig.LOWER)
    bt, so = body.boots(S, 1.20, top=.20, tri=850, vox=.010)
    for ob, s2, n in zip(bt, so, 'lr'):
        k.add(ob, cuir2, ['shin_' + n, 'foot_' + n, 'toe_' + n], soft=.5)
        k.add(s2, cuir2, ['foot_' + n, 'toe_' + n], it=2)
        an, kn = J['an_' + n], J['kn_' + n]
        rows = [[an + (kn - an) * t + A([math.sin(a) * r, -math.cos(a) * r * 1.05, 0]) for a in np.linspace(-1.35, 1.35, 11)] for t, r in ((.18, .098), (.22, .092), (.55, .112), (.95, .122), (1.0, .128))]
        k.add(geo.outward(geo.grid('jambiere', A(rows), thick=.008)), plaque, 'shin_' + n)
    for n in 'lr':  # bras nus, avant-bras cerclés
        so = Solid(np.minimum(J['sh_' + n], J['wr_' + n]) - .16, np.maximum(J['sh_' + n], J['wr_' + n]) + .16, .010)
        body.arms(so, S, 1.12, .0, 1.08, side=n)
        a, b = J['sh_' + n], J['el_' + n]
        so.ell(a * .45 + b * .55 + A([0, -.022, 0]), (.076, .078, .115), .04, rot=np.stack([np.cross(unit(b - a), (0, 1, 0)), (0, 1, 0), unit(b - a)], 1))
        so.ell(b * .75 + J['wr_' + n] * .25, (.080, .080, .10), .04)
        ar = so.mesh('bras')
        decimate(ar, 1000)
        geo.attr(ar, 'blush', np.clip(1 - np.linalg.norm(coords(ar) - b, axis=1) / .15, 0, 1))
        k.add(ar, peau, ['chest', 'clavicle_' + n, 'upperarm_' + n, 'forearm_' + n, 'hand_' + n], soft=.25, it=4)
        k.add(body.fist(S, n, .024, 1.12, tri=900, thick=.003), bande, 'hand_' + n)
        k.add(gear.bracer(S, n, .34, .93, .088, .008, .012, 6, 14), plaque, 'forearm_' + n)
        for q in (.42, .84):
            k.add(gear.bracer(S, n, q - .05, q + .05, .094, .006, .0, 3, 14), chaine, 'forearm_' + n)
        for i, (ob, rv) in enumerate(gear.pauldron(S, n, 3, .118, 1.50, thick=.014, spread=100, tilt=22) if n == 'l' else []):
            q = [(.75, .25), (.4, .6), (.1, .9), (0, 1)][i]
            for o in (ob, rv):
                k.add(o, plaque, lambda P, q=q, n=n: {'clavicle_' + n: q[0] + 1e-5, 'upperarm_' + n: q[1]}, it=0)
    zb = J['hips'][2] + .02 * S.H
    pan = body.skirt(S, zb + .03, .62, .275, .340, (-.27, .27), 26, 9, .012, .012, 4, .09, 3, sq=(1, 1.02), freq=6, c=(0, -.06))
    k.add(pan, cuir, body.skirt_bind(S, zb, 1.0), it=4)
    k.add(body.skirt(S, zb + .02, .78, .265, .30, (.26, .74), 20, 7, .010, .016, 5, .16, 8, sq=(1, .92), freq=7), cuir, body.skirt_bind(S, zb, .9), it=4)
    # enclume portée en joug sur la nuque, coussin de cuir, chaînes d'arrimage passant sous les bras
    e0 = J['neck'] + A([.02, .235, .055])
    Me = geo.M4(geo.R('Y', 5) @ geo.R('X', -14), e0, 1.18)
    en = geo.xf(sourd.enclume(), Me)
    k.add(en, masse, 'chest', den=1.1, keep=True)
    k.add(geo.xf(geo.box('coussin', (0, 0, 0), (.30, .13, .055), .05, 3), geo.M4(geo.R('X', -14), e0 + A([0, -.035, -.150]))), cuir2, 'chest')
    for x in (-.20, .17):
        a_ = np.linspace(0, 2 * math.pi, 18)
        Q = [(Me @ A([x, math.cos(t) * .115, .035 + math.sin(t) * .125, 1]))[:3] for t in a_]
        cz, _ = geo.chain(Q, .072, .050, .0085, 7, 4)
        k.add(cz, chaine, 'chest', it=0)
    b = gear.belt(S, sh, zb + .035, .085, .011, (0, .05, 0), off=.024)
    k.add(b[0], cuir2, 'hips'); k.add(b[1:], chaine, 'hips')
    # chaînes croisées sur le torse
    t = body.bvh(sh)
    for tl, z0 in (((.72, 0, .70), .05), ((-.72, 0, .70), .03)):
        st = body.wrap_strap(sh, J['chest'] + A([0, .02, z0]), tl, 0, 1, .01, .001, (0, 0, 0), 40, .026)
        P = coords(st).reshape(-1, 6, 3).mean(1)
        import bpy
        bpy.data.objects.remove(st)
        ch, _ = geo.chain(P, .078, .054, .0088, 7, 4)
        k.add(ch, chaine, ['spine', 'chest'], it=0)
    # tête
    c, r = gear.hc(S)
    q = S.H / 1.8 * .86
    so = Solid(c - .26, c + .26, .010)
    so.ell(c, r * .88 + .008, 0)
    so.cone(c + A([0, .02, -.03]), J['neck'] + A([0, .0, -.02]), .095, .125, .05)
    co = so.mesh('cagoule'); decimate(co, 700)
    k.add(co, cuir2, gear.HOOD_BIND(S), it=3)
    k.add(geo.xf(geo.box('foyer', (0, -.093, -.005), (.054, .004, .070), .002, 1), geo.M4(p=c, s=q)), feu, 'head', keep=True)
    m = geo.xf(mask(), geo.M4(p=c, s=q))
    k.add(m, fonte, 'head', den=1.4, keep=True)
    rays = [((c[0] + x * q, c[1] - .7, c[2] + z * q), (0, 1, 0)) for x in (-.076, .076) for z in (.088, .02, -.055, -.102)] + [((c[0] + x * q, c[1] - .7, c[2] + z * q), (0, 1, 0)) for x in (-.03, .03) for z in (.098, -.108)]
    k.add(body.studs(m, rays, .012, 6), chaine, 'head')
    # gorgerin
    u = np.linspace(.54, 1.46, 26) * 2 * math.pi
    rows = [np.stack([J['neck'][0] + np.sin(u) * rr, J['neck'][1] + .02 - np.cos(u) * rr * .95, J['neck'][2] + z + 0 * u - .045 * np.cos(u)], 1) for rr, z in ((.275, -.12), (.250, -.06), (.205, -.01), (.165, .035), (.170, .045))]
    k.add(geo.outward(geo.grid('gorgerin', A(rows), thick=.010)), plaque, 'chest')
    # arme : poignée de chaîne, maillons, bloc
    M = S.b['weapon_r'].M @ geo.M4(geo.R('X', -90))
    k.add(geo.xf(geo.sweep('poignee', [(0, 0, z) for z in np.linspace(-.115, .115, 6)], .021, 9), M), cuir2, 'weapon_r')
    for z in (-.12, .12):
        k.add(geo.xf(geo.lathe('virole', [(.022, z - .014), (.031, z - .010), (.031, z + .010), (.022, z + .014)], 10), M), chaine, 'weapon_r')
    ch, cen = geo.chain([gp + A([0, -.10, 0]), pts[-1]], .098, .066, .0112, 8, 5, 'grosse')
    seg = LC / N
    def cw(P):
        i = np.clip(((-(P[:, 1] - pts[0][1])) / seg).astype(int), 0, N - 1)
        # un maillon entier suit un seul os
        s_ = np.clip(np.searchsorted((A([-(q_[1] - pts[0][1]) for q_ in cen[:-1]]) + A([-(q_[1] - pts[0][1]) for q_ in cen[1:]])) / 2, -(P[:, 1] - pts[0][1])), 0, len(cen) - 1)
        i = np.clip((A([-(q_[1] - pts[0][1]) for q_ in cen])[s_] / seg).astype(int), 0, N - 1)
        return {f'ch{j + 1}': (i == j) * 1.0 for j in range(N)}
    k.add(ch, chaine, cw, it=0)
    B = geo.look(pts[-1], (0, 1, 0), (1, 0, 0))
    bl = geo.xf(block(), B)
    k.add(bl, masse, 'bloc', den=1.2, keep=True)
    ring = geo.xf(geo.sweep('anneau', [(math.cos(a) * .050, 0, math.sin(a) * .050 - .012) for a in np.linspace(0, 6.283, 14, endpoint=False)], .015, 6, up=(0, 1, 0), closed=True), B)
    k.add(ring, chaine, 'bloc')
    k.add(body.studs(bl, [(pts[-1] + A([sx * .15, -.23 + dz * .12, .6]), (0, 0, -1)) for sx in (-1, 1) for dz in (-1, 1)], .017, 7), chaine, 'bloc')
    finish(k, lambda arm: write_all(arm, S, clips(S)))


def clips(S):
    J, H = S.j, S.H
    P = Human(S)
    seg = LC / N
    cache = {}

    def solve_chain(D, c):
        """Chaîne entre le poing et le bloc : flèche d'une corde molle, jamais sous le sol."""
        W = D['weapon_r'] @ S.b['weapon_r'].M
        a = W[:3, 3] + W[:3, 1] * .10
        e = A(c['bloc'], float)
        v = e - a
        d = np.linalg.norm(v)
        if d > LC * 1.10:  # un léger jeu entre maillons évite de décoller le bloc du sol
            e = a + v / d * LC * 1.10
            v = e - a
            d = LC * 1.10
        sag = math.sqrt(max(0, 3 / 8 * d * (LC - d)))
        sd = c.get('fl', A([0, 0, -1.0]))
        sd = sd - unit(v) * (sd @ unit(v))
        sd = unit(sd) if np.linalg.norm(sd) > 1e-3 else A([0, 1.0, 0])
        t = np.linspace(0, 1, 60)
        q = a + v * t[:, None] + sd * (4 * sag * t * (1 - t))[:, None]
        q[:, 2] = np.maximum(q[:, 2], .02)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        ps = np.stack([np.interp(np.linspace(0, s[-1], N + 1), s, q[:, i]) for i in range(3)], 1)
        out = {}
        for i in range(N):
            Rm = swing((0, -1, 0), ps[i + 1] - ps[i])
            M = np.eye(4); M[:3, :3] = Rm; M[:3, 3] = ps[i] - Rm @ S.b[f'ch{i + 1}'].head
            out[f'ch{i + 1}'] = M
        d_ = A(c['bd'], float)
        Rm = swing((0, -1, 0), d_)
        Rm = Rm @ rx((0, float(c.get('br', [0])[0]), 0))
        M = np.eye(4); M[:3, :3] = Rm; M[:3, 3] = e - Rm @ S.b['bloc'].head
        out['bloc'] = M
        return out

    def mk(n):
        def f(D, c):
            if n == 'ch1':
                cache['o'] = solve_chain(D, c)
            return cache['o'][n]
        return f
    P.extra = {**{f'ch{i + 1}': mk(f'ch{i + 1}') for i in range(N)}, 'bloc': mk('bloc')}
    top = .06 + 2 * HB   # hauteur de l'anneau, bloc posé
    c = J['chest']
    W = (A([-.58, -.26, c[2] - .52]), (-.10, -.75, -.65), (-.10, -.70, .70))
    L = (A([.52, -.36, c[2] - .42]), (-.30, -.80, .50), (.2, -.75, -.65))
    g0 = A([-.62, -.78, top])
    m = Moves(P, W, L, H, feet=((.02, -.09, 0), (-.03, .08, 0)), crouch=.026, lean=9, rest={'bloc': g0, 'bd': (0, .0, -1), 'br': (0,)})
    out = {'Idle': m.idle(3.8, 1.5, 9)}
    # Marche : le bloc traîne au sol, tiré à chaque pas.
    Ww = (A([-.60, .02, c[2] - .55]), (-.15, .45, -.88), (-.10, -.88, -.45))

    def drag(g0, T, base, amp, z=0.0, bd=(0, .30, -1), ax=1):
        """Le bloc suit au bout de la chaîne ; ax : axe du déplacement (0 de côté, 1 d'avant en arrière)."""
        d, f, lp = g0
        real = m.base

        def g(t):
            a = t / T * 2 * math.pi
            pull = amp * math.sin(a - .6) + amp * .3 * math.sin(2 * a)
            off = A([.03 * math.sin(a), pull, 0]) if ax else A([pull, .03 * math.sin(a), 0])
            tilt = A(bd, float) * (1 + .33 * math.sin(a - .6) * A([1, 1, 0])) + A([.05 * math.sin(a), 0, 0])
            m.base = lambda: {**real(), 'bloc': base + off + A([0, 0, z + z * .6 * math.sin(2 * a)]), 'bd': unit(tilt), 'br': A([4 * math.sin(a)])}
            try:
                return f(t)
            finally:
                m.base = real
        return d, g, lp
    gait = lambda v, T, **kw: m.gait(v, T, W=Ww, **kw)
    run = dict(duty=.52, lift=.10, bob=.017, sway=.024, twist=12, lean=21, arm=.042, width=.9, roll=5, pitch=(-12, 40))
    out['Walk'] = drag(gait(1.3, 1.36, duty=.64, lift=.075, bob=.012, sway=.028, twist=9, lean=11, arm=.030, width=1.0, roll=4.5, pitch=(-12, 30)), 1.36, A([-.74, .62, top - .01]), .07)
    out['Run'] = drag(gait(2.2, .98, **run), .98, A([-.76, .78, top + .02]), .09, .02)
    # À reculons et de côté : le bloc traîne toujours à l'opposé du déplacement.
    out['Back'] = drag(m.gait(1.0, 1.24, .66, .065, pitch=(-6, 24), sway=.020, twist=4, bob=.010, roll=3, nod=1.4, lean=9, arm=.012, way='b'), 1.24, A([-.66, -.98, top - .01]), .06, bd=(0, -.26, -1))
    side = dict(duty=.66, lift=.065, pitch=(0, 12), sway=.010, twist=0, bob=.010, roll=2.5, nod=1.2, lean=9, arm=.010, width=1.12)
    Wl = (A([-.62, -.24, c[2] - .50]), (-.20, -.75, -.60), (-.10, -.65, .72))
    Wr = (A([-.34, -.50, c[2] - .48]), (.25, -.75, -.60), (-.05, -.65, .75))
    out['Side_L'] = drag(m.gait(.85, .92, W=Wl, way='l', **side), .92, A([-1.12, -.52, top - .01]), .045, bd=(-.24, 0, -1), ax=0)
    out['Side_R'] = drag(m.gait(.85, .92, W=Wr, way='r', **side), .92, A([.12, -1.12, top - .01]), .045, bd=(.24, 0, -1), ax=0)
    out['Entrance'] = drag(m.rally(2.2, .98, 2, (A([-.66, -.14, c[2] - .18]), (-.35, -.55, -.75), (-.2, -.7, .7)), (A([.66, -.30, c[2] + .10]), (.10, -.45, .88), (.35, -.88, -.3)), 15, W=Ww, **run), .98, A([-.76, .78, top + .02]), .09, .02)
    sh = J['sh_r']
    R0 = lambda a, r, z, x0=-.25, y0=-.15: A([x0 + math.sin(math.radians(a)) * r, y0 - math.cos(math.radians(a)) * r, z])  # 0 = devant, + = gauche du Sourd
    # Écrasement : traction, moulinet arrière, passage par-dessus l'épaule, impact à mi-clip à ~2 m devant.
    y_hit = -1.95
    out['Attack_B'] = m.keyed(2.2, {
        'w': [(0, W), (.12, (A([-.50, .10, c[2] - .30]), (-.2, .6, -.75), (-.1, -.75, -.6))), (.27, (A([-.40, .22, c[2] + .28]), (-.15, .90, .30), (-.1, -.3, .95))), (.385, (A([-.26, .10, c[2] + .64]), (.0, .88, .45), (.05, -.45, .88)), True), (.455, (A([-.18, -.36, c[2] + .56]), (.05, -.60, .80), (0, -.8, -.6))), (.50, (A([-.10, -.62, c[2] - .08]), (.0, -.85, -.10), (0, -.12, -.99))), (.56, (A([-.10, -.62, c[2] - .30]), (.0, -.95, .05), (0, .05, -.99))), (.74, (A([-.18, -.58, c[2] - .26]), (.0, -.95, .15), (0, -.15, -.98))), (.88, (A([-.48, -.36, c[2] - .44]), (-.1, -.85, -.35), (-.1, -.40, .85))), (1, W, True)],
        's': [(0, L), (.27, (A([.30, -.42, c[2] - .05]), (-.5, -.5, .7), (-.2, -.8, -.5))), (.385, (A([.10, -.18, c[2] + .58]), (.0, .80, .45), (-.4, -.35, .85))), (.455, (A([.06, -.46, c[2] + .48]), (.05, -.6, .8), (-.3, -.75, -.6))), (.51, (A([.10, -.64, c[2] - .14]), (.0, -.85, -.1), (-.2, -.1, -.95))), (.66, (A([.24, -.55, c[2] - .28]), (-.2, -.9, .2), (-.1, -.3, -.95))), (1, L, True)],
        'bloc': [(0, g0), (.10, (-.70, -.45, top + .05)), (.22, (-.80, .95, .95)), (.32, (-.45, 1.30, 2.05)), (.385, (-.28, 1.02, 2.95)), (.43, (-.20, .20, 3.72)), (.465, (-.12, -1.20, 3.05)), (.488, (-.10, -1.90, 1.55)), (.50, (-.10, y_hit, top - .05)), (.525, (-.10, y_hit - .02, top + .05)), (.55, (-.10, y_hit, top - .05), True), (.72, (-.10, y_hit, top - .05), True), (.86, (-.38, -1.35, top)), (1, g0, True)],
        'bd': [(0, (0, 0, -1)), (.10, (0, .4, -1)), (.22, (-.2, .9, -.35)), (.32, (-.1, .8, .55)), (.385, (0, .35, .95)), (.43, (0, -.4, .95)), (.465, (0, -.95, .30)), (.50, (.04, -.12, -1)), (.525, (.06, .06, -1)), (.55, (.05, -.05, -1), True), (.72, (.05, -.05, -1), True), (.86, (0, -.2, -1)), (1, (0, 0, -1), True)],
        'fl': [(0, (0, 0, -1)), (.2, (0, 0, -1)), (.38, (0, 0, -1)), (.46, (0, .5, .5)), (.52, (0, 0, -1)), (1, (0, 0, -1))],
        'hip': [(0, (0, 0, 0)), (.14, (.01, .015, -.03)), (.30, (-.01, .035, -.01)), (.40, (0, .045, .012)), (.50, (0, -.055, -.055)), (.56, (0, -.065, -.085)), (.74, (0, -.05, -.06)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.24, (-2, 0, -18)), (.40, (-8, 0, -4)), (.51, (10, 0, 5)), (.60, (13, 0, 5)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.22, (-2, 4, -14)), (.40, (-14, 0, -3)), (.51, (14, 0, 3)), (.60, (18, 0, 3)), (.80, (8, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.22, (-4, 4, -20)), (.40, (-18, 0, -4)), (.51, (16, 0, 4)), (.60, (21, 0, 4)), (.80, (8, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.24, (2, 0, 34)), (.40, (16, 0, 4)), (.51, (-20, 0, 0)), (.62, (-26, 0, 0)), (1, (0, 0, 0), True)],
        'foot_l': [(0, (0, 0, 0)), (.38, (0, 0, 0), True), (.45, (0, -.04, .05)), (.50, (.01, -.07, 0), True), (.78, (.01, -.07, 0), True), (.88, (0, -.03, .03)), (.97, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.44, (0, 0, 0)), (.53, (18, 0, 0)), (.70, (20, 0, 0)), (.9, (0, 0, 0))]})
    # Fauchage : le bloc rase le sol en arc de droite à gauche.
    arc = lambda a, r, z: R0(a, r, z)
    out['Attack_A'] = m.keyed(1.9, {
        'w': [(0, W), (.16, (A([-.62, .0, c[2] - .36]), (-.6, .5, -.5), (-.4, -.75, -.3))), (.38, (A([-.62, .16, c[2] - .10]), (-.75, .62, -.05), (-.45, -.60, .5)), True), (.46, (A([-.46, -.44, c[2] - .08]), (-.75, -.6, -.1), (.55, -.75, .1))), (.50, (A([-.14, -.62, c[2] - .10]), (-.05, -.98, -.05), (.95, -.05, .1))), (.58, (A([.26, -.46, c[2] - .02]), (.85, -.40, .05), (.35, .80, .3))), (.70, (A([.30, -.36, c[2] - .10]), (.80, -.30, -.35), (.3, .85, .1))), (.86, (A([-.20, -.50, c[2] - .40]), (.0, -.8, -.6), (.1, -.65, .75))), (1, W, True)],
        'bloc': [(0, g0), (.14, (-1.05, -.35, top + .12)), (.30, (-1.45, .60, .85)), (.38, (-1.30, 1.05, 1.05)), (.44, (-1.85, -.05, 1.10)), (.475, (-1.35, -1.45, 1.10)), (.50, (-.20, -2.00, 1.08)), (.535, (1.05, -1.55, 1.10)), (.58, (1.62, -.55, 1.18)), (.66, (1.35, .15, .95)), (.76, (.72, -.75, top)), (.80, (.60, -.85, top + .03)), (.90, (-.05, -.95, top)), (1, g0, True)],
        'bd': [(0, (0, 0, -1)), (.14, (-.5, .2, -.8)), (.30, (-.7, .55, -.4)), (.44, (-.95, 0, -.15)), (.475, (-.6, -.75, -.1)), (.50, (0, -1, -.1)), (.535, (.65, -.75, -.1)), (.58, (.95, -.2, -.1)), (.66, (.8, .4, -.5)), (.76, (.1, .1, -1)), (.80, (0, 0, -1)), (1, (0, 0, -1), True)],
        'hip': [(0, (0, 0, 0)), (.36, (-.025, .03, -.02)), (.50, (.01, -.05, -.04)), (.62, (.025, -.045, -.04)), (1, (0, 0, 0), True)],
        'hipr': [(0, (0, 0, 0)), (.36, (0, 3, -24)), (.50, (4, 0, 8)), (.62, (4, -2, 26)), (1, (0, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.36, (-2, 3, -18)), (.50, (4, 0, 8)), (.62, (5, -3, 20)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.36, (-5, 3, -26)), (.50, (4, 0, 12)), (.62, (6, -3, 28)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.36, (4, 0, 52)), (.50, (-4, 0, -14)), (.62, (-6, 0, -46)), (1, (0, 0, 0), True)],
        's': [(0, L), (.36, m.dw(L, (.0, -.06, .09), (0, 0, -10))), (.56, m.dw(L, (.12, .13, .06), (0, 0, -30))), (1, L, True)],
        'foot_l': [(0, (0, 0, 0)), (.34, (0, 0, 0), True), (.43, (0, -.04, .05)), (.49, (.01, -.07, 0), True), (.78, (.01, -.07, 0), True), (.88, (0, -.03, .03)), (.97, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.44, (0, 0, 0)), (.55, (20, 0, 10)), (.70, (20, 0, 10)), (.9, (0, 0, 0))]})
    stay = {'bloc': [(0, g0)], 'bd': [(0, (0, 0, -1))]}
    out['Hit'] = m.hit(.55)
    out['Stagger'] = m.stagger(1.8)
    out['Death'] = m.death_front(2.4)
    out['Death_B'] = m.death_side(2.0, .040)
    pulled = Track([(0, g0), (.62, g0, True), (1.25, (-1.26, -.34, top), True), (2.2, (-1.26, -.34, top), True)])
    d, f, lp = m.death_back(2.2, .050)
    real = m.base

    def back(t):
        m.base = lambda: {**real(), 'bloc': pulled(t)}
        try:
            return f(t)
        finally:
            m.base = real
    out['Death_C'] = d, back, lp
    # Achevé : à genoux d'un bloc, puis le front au sol, les bras ouverts.
    J_ = m.knees(.02, .16, .36)
    z = J_['hip'][-1][1][2]
    gw = (A([-.60, -.62, c[2] + .10]), (-.30, .10, .95), (-.1, -.95, .1))
    gs = (A([.60, -.62, c[2] + .14]), (.30, .10, .95), (.1, -.95, .1))
    out['Executed'] = m.keyed(2.3, {**J_,
        'hip': J_['hip'][:-1] + [(.54, (.01, .02, z - .01)), (.70, (.01, .05, z - .035)), (.74, (.01, .05, z - .028)), (.80, (.01, .05, z - .035), True), (1, (.01, .05, z - .035), True)],
        'hipr': [(0, (0, 0, 0)), (.08, (-8, 0, 6)), (.36, (4, 0, 0)), (.50, (-2, 0, 0)), (.70, (30, 0, 0)), (.80, (28, 0, 0), True), (1, (28, 0, 0), True)],
        'spine': [(0, (0, 0, 0)), (.08, (-14, 0, 6)), (.36, (12, 0, 0)), (.50, (-8, -3, 0)), (.70, (26, 0, 0)), (.80, (24, 0, 0), True), (1, (24, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.07, (-18, 0, 10)), (.36, (14, 0, 0)), (.50, (-12, -4, 0)), (.70, (28, 0, 0)), (.80, (25, 0, 0), True), (1, (25, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.06, (12, 0, 0)), (.16, (-26, 0, 8)), (.38, (18, 0, 0)), (.52, (-24, 6, 0)), (.70, (6, 4, 0)), (.76, (16, 4, 4)), (.84, (10, 4, 6), True), (1, (10, 4, 6), True)],
        'w': [(0, W), (.10, m.dw(W, (-.05, .02, .08), (-18, 0, 16))), (.36, m.dw(W, (-.03, -.02, -.02))), (.52, m.dw(W, (-.05, .03, .02))), (.70, gw), (.82, gw, True), (1, gw, True)],
        's': [(0, L), (.10, m.dw(L, (.06, 0, .10), (-18, 0, -18))), (.36, m.dw(L, (.02, -.03, -.03))), (.52, m.dw(L, (.05, .04, .04))), (.70, gs), (.82, gs, True), (1, gs, True)]})
    return out
