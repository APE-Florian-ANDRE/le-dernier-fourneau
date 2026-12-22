"""Commun aux attributs d'élite. Repère : origine à l'os « chest », +Z vers le cou, -Y devant, buste redressé ; mètres.
Gabarit relevé sur piocheur, rôdeur et arbalétrier : devant y -0,20 à -0,24, dos y +0,13 à +0,19, épaules x ±0,23 z +0,27."""
import numpy as np
from lib import geo
from lib.body import NZ
from lib.sdf import coords, push, set_coords

A = np.array


def dents(ob, spots, to):
    """Coups reçus : [(centre, rayon, profondeur)], enfoncés vers le point `to` ; les deux faces de la tôle suivent."""
    P = coords(ob).astype(float)
    d = np.zeros_like(P)
    for c, r, h in spots:
        v = A(to, float) - A(c, float)
        q = np.linalg.norm(P - A(c), axis=1) / r
        d += (1.45 * h * np.exp(-q * q * 1.6))[:, None] * v / np.linalg.norm(v)
    set_coords(ob, P + d)
    return ob


def rough(ob, amp=.0015, freq=20):
    return push(ob, lambda P, N: amp * NZ(P, freq, 2))


def strap(name, pts, up, w=.036, t=.005, n=22):
    """Sangle souple passant par pts ; up : normale par point."""
    return geo.strap(name, geo.smooth_path(pts, n), w, t, geo.smooth_path(up, n))


def buckle(p, nrm, along, w=.026, h=.022, r=.0036):
    th = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    sq = lambda v: np.sign(v) * np.abs(v) ** .55
    M = geo.look(p, nrm, along)
    b = geo.sweep('boucle', np.stack([sq(np.cos(th)) * h, sq(np.sin(th)) * w, 0 * th + .004], 1), r, 5, up=(0, 0, 1), closed=True)
    a = geo.sweep('ardillon', [(-h, 0, .005), (0, 0, .009), (h * 1.05, 0, .006)], r * .75, 5)
    return [geo.xf(b, M), geo.xf(a, M)]


def harness(k, cuir, fer, w=.036, x=.115, low=-.20):
    """Bretelles de portage : du dossier, par-dessus l'épaule, le long du torse, puis sous le bras. Bouclées devant."""
    for s in (-1, 1):
        P = [(s * x, .200, .150), (s * (x + .010), .165, .275), (s * (x + .018), .060, .362), (s * (x + .018), -.075, .368), (s * (x + .022), -.185, .290), (s * (x + .035), -.232, .150),
             (s * (x + .065), -.222, .020), (s * .232, -.130, -.090), (s * .245, .020, -.150), (s * .185, .150, low + .01), (s * .120, .200, low)]
        U = [(0, 1, .2), (0, 1, .6), (0, .5, 1), (0, -.3, 1), (0, -1, .6), (s * .1, -1, .1), (s * .4, -1, 0), (s, -.4, 0), (s, .3, 0), (s * .5, 1, 0), (0, 1, 0)]
        k.add(strap('bretelle', P, U, w, .006, 23), cuir)
        k.add(buckle((s * (x + .036), -.240, .150), (s * .1, -1, .1), (0, 0, 1), w * .70, .021, .0034), fer)
