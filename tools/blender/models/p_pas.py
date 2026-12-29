"""Des pas dans la neige : une croûte basse, six empreintes profondes à bourrelet, orteils vers +Y. 2 m de long. Rien d'autre à côté : le jeu dit ce que l'on y lit."""
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array
#: Centre de chaque pas, et de combien il tourne vers l'extérieur.
STEPS = [((-1) ** i * .115, -.80 + i * .32, (-1) ** i * -.16) for i in range(6)]


def sole(x, y):
    """Distance signée à une semelle de 29 cm, talon en bas."""
    w = .050 + .010 * np.sin((y + .145) / .29 * np.pi * 1.35 - .5)
    return np.hypot(x / w, np.maximum(0, np.abs(y) - .095) / .050 + 0 * x) - 1


def ground(x, y):
    """Hauteur de la croûte, pas compris."""
    rag = .035 * np.sin(y * 9 + 1) + .025 * np.sin(y * 21 + x * 5) + .02 * np.sin(x * 17)   # un bord mangé, jamais droit
    edge = np.clip(1 - np.hypot(np.maximum(0, np.abs(x) - .13 + rag) / .24, np.maximum(0, np.abs(y) - .76 + rag) / .26), 0, 1)
    z = -.022 + .080 * (edge * edge * (3 - 2 * edge)) + .005 * np.sin(x * 19 + y * 7) * edge + .003 * np.sin(y * 23 - x * 11) * edge
    for cx, cy, a in STEPS:
        c, s = np.cos(a), np.sin(a)
        u, v = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c
        d = sole(u, v)
        z = z + .014 * np.exp(-((d - .55) / .38) ** 2) - .040 / (1 + np.exp(d * 9)) + .010 * np.exp(-((v + .012) / .016) ** 2) / (1 + np.exp(d * 9))
    return z


def build():
    k = Kit('p_pas', 1024, maxtri=9000)
    ne = mats2.snow('neige')
    ta = mats.cloth('tassee', (.400, .455, .540), weave=900, soot=.10, mud=.20, folds=.2)
    x, y = np.meshgrid(np.linspace(-.42, .42, 85), np.linspace(-1.08, 1.08, 200))
    k.add(geo.outward(geo.grid('croute', np.stack([x, y, ground(x, y)], -1))), ne, sharp=60)
    # au fond de chaque pas, la neige tassée, plus sombre : c'est elle qui se voit de loin
    t, th = np.meshgrid(np.linspace(.02, 1, 7), np.linspace(0, 2 * np.pi, 28, endpoint=False), indexing='ij')
    for cx, cy, a in STEPS:
        v = .146 * t * np.sin(th)
        u = (.052 + .010 * np.sin((v + .145) / .29 * np.pi * 1.35 - .5)) * t * np.cos(th)
        px, py = cx + u * np.cos(a) - v * np.sin(a), cy + u * np.sin(a) + v * np.cos(a)
        o = geo.grid('fond', np.stack([px, py, ground(px, py) + .004], -1), True)
        if sum(p.normal.z for p in o.data.polygons) < 0:   # un disque ouvert n'a pas de dehors : on le tourne vers le ciel
            o.data.flip_normals()
        k.add(o, ta, sharp=60)
    finish(k, quality=80)
