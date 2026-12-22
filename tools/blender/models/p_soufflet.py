"""Grand soufflet de forge : bâti de chêne, plateaux, peau à trois plis, tuyère de fer vers +Y. Clip « Souffle » en boucle (2 os)."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import plank, grain, hoop
from lib.clips import write_all
from lib.rig import Skel
from lib.solve import about, rx

A = np.array
PIV = A([0, .56, .86])     # charnière, côté tuyère


def outline(k=1.0, n=30):
    """Contour en goutte d'un plateau : large à l'arrière (-Y), étroit à la tuyère (+Y)."""
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    y = -np.cos(t)
    w = .345 * np.sqrt(np.clip(1 - y ** 2, 0, 1)) ** .62 * (1 - .38 * (y + 1) / 2 * 1.0) + .055 * (y > .2) * (y - .2)
    w = np.maximum(w, .075 * (y > 0))
    return np.stack([np.sin(t).clip(-1, 1) * 0 + np.sign(np.sin(t)) * w * k, y * .56 * k, 0 * t], 1)


def build():
    S = Skel()
    S.H = 1.0
    S.add('socle', None, (0, 0, 0), (0, 0, .5), .5)
    S.add('plateau', 'socle', PIV, PIV + A([0, -1.0, .05]), .3)
    k = Kit('p_soufflet', 1024, S, 7600)
    bo = mats.wood('chene', (.150, .088, .046), wear=.7, soot=.5, mud=.3, edge=.006)
    pe = mats.leather('peau', (.080, .043, .025), wear=.9, soot=.45, mud=0, edge=.006, burn=.4)
    fe = mats.iron('fer', (.13, .121, .113), rust=.45, wear=1.0, soot=.6, edge=.004)
    ou = outline()
    TILT = geo.R('X', -13)                       # plateau haut ouvert au repos
    up = lambda P: (A(P) - A([0, PIV[1], 0])) @ TILT.T + A([0, PIV[1], PIV[2] + .030])
    lo = lambda P: A(P) + A([0, 0, PIV[2] - .045])
    # plateaux : trois ais détourés, traverses
    for f, b, sg in ((lo, 'socle', -1), (up, 'plateau', 1)):
        o = geo.plate('ais', [(x, y) for x, y, _ in ou], .036, .006, 1)
        geo.xf(o, geo.R('X', -90))
        c = geo.coords(o).astype(float)
        geo.set_coords(o, f(c * A([1, -1, 1]))); geo.outward(o)
        k.add(grain(o, 1, sg), bo, b)
        for y in (-.36, .06):
            w = np.interp(y, [-.56, -.3, .1, .56], [.16, .33, .26, .08])
            t = plank((0, 0, 0), (w, .036, .016), 0, seed=int(y * 20) + sg, bev=.005)
            geo.set_coords(t, f(geo.coords(t).astype(float) + A([0, y, sg * .034])))
            k.add(t, bo, b)
            for x in (-.7, -.2, .2, .7):
                p = f(A([[x * w, y, sg * .050]]))[0]
                k.add(geo.rivet(p, (0, 0, sg), .011, k=6), fe, b)
    # peau plissée entre les deux plateaux
    rows, wt = [], []
    M = 13
    for i in range(M):
        q = i / (M - 1)
        fold = abs(math.sin(q * 3 * math.pi))
        op = np.clip((.56 - ou[:, 1]) / 1.12, 0, 1)[:, None]
        sc = 1 + (.105 * fold - .020) * op ** .7
        P0, P1 = lo(ou * sc * A([1, 1, 0])), up(ou * sc * A([1, 1, 0]))
        rows.append(P0 * (1 - q) + P1 * q)
        wt += [q] * len(ou)
    sk = geo.outward(geo.grid('peau', A(rows), True))
    geo.axisuv(sk, (0, 0, .8), (0, 0, 1.1), .3)
    W = A(wt)
    k.add(sk, pe, lambda P: {'plateau': W[:len(P)], 'socle': 1 - W[:len(P)]}, it=0, keep=True)
    for f, b in ((lo, 'socle'), (up, 'plateau')):      # clous de tapissier et lisière
        k.add(geo.sweep('lisiere', f(ou * 1.012), .011, 5, (.5, 1.3), up=(0, 0, 1), closed=True), pe, b)
        for i in range(0, len(ou), 2):
            p = ou[i] * 1.030
            k.add(geo.rivet(f(p[None])[0], (ou[i][0], ou[i][1] * .5, 0), .010, k=5), fe, b)
    # tuyère et bride
    P = geo.smooth_path([(0, .50, PIV[2]), (0, .66, PIV[2] - .010), (0, .82, PIV[2] - .035), (0, .98, PIV[2] - .070)], 12)
    k.add(geo.sweep('tuyere', P, np.linspace(.075, .034, 12), 14), fe, 'socle')
    for i in (3, 10):
        k.add(geo.xf(hoop(np.linspace(.075, .034, 12)[i] + .001, 0, .024, .008, 18), geo.look(P[i], P[min(i + 1, 11)] - P[i - 1])), fe, 'socle')
    # bâti : montants, longerons, patins, écharpes
    for sx in (-1, 1):
        x = sx * .405
        for y, h in ((-.30, 1.10), (.36, .98)):
            k.add(plank((x, y, h / 2), (.032, .042, h / 2), 2, seed=int(y * 30) + sx, bev=.007), bo, 'socle')
        k.add(plank((x, .03, .030), (.045, .50, .030), 1, seed=7 + sx, bev=.009), bo, 'socle')
        k.add(plank((x, .03, .795), (.028, .36, .034), 1, seed=9 + sx, bev=.006), bo, 'socle')
        k.add(plank((x, .03, .40), (.018, .42, .030), 1, geo.R('X', 42), seed=12 + sx, bev=.005), bo, 'socle')
        for y, z in ((-.30, .795), (.36, .795), (-.30, .08), (.36, .08)):
            k.add(geo.rivet((x + sx * .034, y, z), (sx, 0, 0), .016, k=7), fe, 'socle')
    for y, z in ((-.30, .765), (.36, .765), (.03, .055)):
        k.add(plank((0, y, z), (.405, .034, .026), 0, seed=int(y * 40), bev=.006), bo, 'socle')
    # perche de manœuvre solidaire du plateau, chaîne courte
    hp = up(A([[0, -.60, .02], [0, -.30, .05]]))
    k.add(geo.sweep('anse', geo.smooth_path([up(A([[-.10, -.50, .03]]))[0], up(A([[-.10, -.66, .035]]))[0], up(A([[0, -.70, .035]]))[0], up(A([[.10, -.66, .035]]))[0], up(A([[.10, -.50, .03]]))[0]], 16), .013, 7), fe, 'plateau')
    c = up(A([[0, -.70, .02]]))[0]
    ch, _ = geo.chain([c, c + A([0, -.004, -.10]), c + A([0, .0, -.22])], .052, .036, .0055, 6, 4)
    k.add(ch, fe, 'plateau')

    def souffle(t):
        p = t / 3.0
        # descente appuyée, remontée lente
        v = .5 - .5 * math.cos(2 * math.pi * (p + .10 * math.sin(2 * math.pi * p)))
        return {'plateau': about(PIV, rx((13 * v, 0, 0)))}
    finish(k, lambda arm: write_all(arm, S, {'Souffle': (3.0, souffle, True)}))
