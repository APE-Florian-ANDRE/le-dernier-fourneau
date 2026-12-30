"""La longe d'une mule, tendue au ras du sol entre deux piquets : 2,6 m de large, la corde à hauteur de cheville. Qui passe s'y prend."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish


def twist(p, r, turn, phase):
    """Un toron : il tourne autour de la corde."""
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.array([0, 1.0, 0]); u = up - t * (t @ up)[:, None]; u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(t, u)
    a = np.linspace(0, turn * 2 * np.pi, len(p)) + phase
    return p + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r


def build():
    k = Kit('p_longe', 512, maxtri=4200)
    bo = mats.wood('piquet', (.135, .088, .052), soot=.35, wear=.75, mud=.6, edge=.004)
    co = mats.cloth('chanvre', (.225, .165, .095), weave=520, soot=.25, mud=.45)
    fe = mats.iron('anneau', (.118, .112, .106), rust=.55, wear=1.0, soot=.3, edge=.003)
    for s, lean, h in ((-1, .10, .40), (1, .13, .44)):
        x = 1.30 * s
        # Penchés vers l'extérieur, contre la corde qui tire.
        q = geo.smooth_path([(x - .02 * s, 0, -.16), (x + lean * .4 * s, .006, h * .5), (x + lean * s, .010 * s, h)], 9)
        k.add(geo.sweep('piquet', q, np.interp(np.linspace(0, 1, 9), [0, .8, 1], [.030, .027, .021]), 9), bo)
        # Trois tours de corde, puis le bout qui pend.
        c = np.array([x + lean * .33 * s, 0, .165]); a = np.linspace(0, 6 * np.pi, 46)
        k.add(geo.sweep('tours', np.stack([c[0] + np.cos(a) * .037, np.sin(a) * .037, c[2] - .024 + .048 * a / a[-1]], 1), .0095, 6), co)
        b = geo.smooth_path([(c[0] + .03 * s, .030, c[2] + .02), (c[0] + .075 * s, .060, .10), (c[0] + .085 * s, .075, .012), (c[0] + .16 * s, .11, .008)], 14)
        k.add(geo.sweep('bout', b, .0085, 6), co)
    n = 72; u = np.linspace(-1, 1, n)
    p = np.stack([u * 1.31, .006 * np.sin(u * 5), .165 - .030 * (1 - u ** 2)], 1)
    for i in range(3):
        k.add(geo.sweep('toron', twist(p, .0068, 26, i * 2 * np.pi / 3), .0072, 5), co)
    # L'anneau du licol, resté dans la corde.
    a = np.linspace(0, 2 * np.pi, 19)
    k.add(geo.sweep('anneau', np.stack([.31 + np.cos(a) * .004, np.sin(a) * .034, .118 + np.cos(a) * .034], 1), .0048, 6), fe)
    finish(k, quality=78)
