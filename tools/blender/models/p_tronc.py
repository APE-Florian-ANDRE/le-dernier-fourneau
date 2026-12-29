"""La caisse des avis, éventrée dans la neige : un petit coffre à fente, couvercle arraché posé contre lui, moraillon pendant. 60 cm."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import nails, plank

A = np.array
W, D, H = .23, .15, .125


def build():
    k = Kit('p_tronc', 512, maxtri=3200)
    bo = mats.wood('caisse', (.175, .110, .062), wear=.8, soot=.3, mud=.5, edge=.005)
    fr = mats.wood('eclat', (.330, .225, .130), wear=.2, soot=.05, edge=.002)
    fe = mats.iron('ferrure', (.125, .118, .110), rust=.55, wear=1.0, soot=.4, edge=.003)
    # la caisse penche : un coin s'est enfoncé
    T = geo.M4(geo.R('Y', 7) @ geo.R('X', -5), (0, .02, H + .008))
    add = k.add

    def put(obs, *a, **o):
        add([geo.xf(ob, T) for ob in (obs if isinstance(obs, list) else [obs])], *a, **o)
    put(plank((0, 0, -H + .010), (W, D, .010), 0, seed=1), bo)
    for s in (-1, 1):
        for i, z in enumerate((-.055, .055)):
            put(plank((0, s * D, z), (W, .011, .056), 0, seed=3 + i + s), bo)
            put(plank((s * W, 0, z), (.011, D - .008, .056), 1, seed=9 + i + s), bo)
        for y in (-D - .013, D + .013):   # équerres de fer aux coins
            put(geo.box('equerre', (s * (W - .018), y, 0), (.020, .0030, H - .006), .001, 1), fe)
        put(nails([(s * (W - .018), -D - .017, z) for z in (-.085, -.03, .03, .085)], (0, -1, 0), .006), fe)
    # le bois arraché autour de la serrure
    for x, h, w in ((-.050, .050, .010), (-.022, .030, .012), (.012, .056, .009), (.040, .036, .011)):
        put(geo.sweep('echarde', [(x, -D - .006, H - .060), (x + .004, -D - .016, H - .040 + h * .4), (x + .010, -D - .030, H - .045 + h)], [w, w * .7, .0008], 5, (1, .45)), fr, it=0)
    put(geo.box('platine', (.004, -D - .016, .028), (.040, .0030, .034), .001, 1, rot=geo.R('Y', 14)), fe)
    put(geo.sweep('moraillon', geo.smooth_path([(.010, -D - .020, .020), (.018, -D - .046, -.006), (.030, -D - .052, -.060)], 10), [.012] * 10, 6, (1, .28)), fe)
    # le couvercle, fendu, appuyé contre le flanc
    L = geo.M4(geo.R('Z', 12) @ geo.R('Y', -58), (W + .135, -.035, .118))
    for i, y in enumerate((-.078, .072)):
        add(geo.xf(plank((0, y, 0), (.152 - .012 * i, .074, .011), 0, seed=21 + i), L), bo)
    add(geo.xf(geo.box('fente', (.010, -.003, .0115), (.050, .006, .0016), .0005, 1), L), fe)
    for x in (-.110, .110):
        add(geo.xf(geo.box('barre', (x, 0, .0135), (.014, .146, .0030), .001, 1), L), fe)
    # trois pièces oubliées, à demi prises dans la neige
    co = mats.bronze('piece', (.42, .27, .10), patina=.25, wear=1.0, soot=.2, edge=.002)
    for x, y, r in ((-.10, -.27, 9), (.06, -.31, -16), (.15, -.25, 22)):
        add(geo.xf(geo.lathe('piece', [(.0005, 0), (.0150, 0), (.0160, .0012), (.0150, .0026), (.0005, .0026)], 16), geo.M4(geo.R('X', r), (x, y, .010))), co)
    finish(k, quality=78)
