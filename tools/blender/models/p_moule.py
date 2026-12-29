"""Le moule à masques : un châssis de fer plein de sable noir, un visage de Sourd pris dedans, une pince et des éclaboussures de fonte. 62 cm de long, à plat, le menton vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.f_rodeur import mask

A = np.array


def build():
    k = Kit('p_moule', 512, maxtri=5200)
    fe = mats.iron('chassis', (.118, .110, .104), rust=.5, wear=1.0, soot=.45, edge=.004)
    sa = mats.cloth('sable', (.050, .044, .040), weave=900, soot=.6, mud=.3)
    fo = mats.iron('fonte', (.30, .285, .27), rust=.12, wear=1.0, soot=.25, edge=.002)
    LX, LY, HZ = .200, .270, .075
    for s in (-1, 1):
        k.add(geo.box('flanc', (s * LX, 0, HZ), (.010, LY + .010, HZ), .004, 1), fe)
        k.add(geo.box('bout', (0, s * LY, HZ), (LX - .010, .010, HZ), .004, 1), fe)
        b = np.linspace(0, math.pi, 10)
        k.add(geo.sweep('poignee', np.stack([0 * b + np.cos(b) * .060, s * (LY + .010 + np.sin(b) * .050), .090 + 0 * b], 1), .0080, 7, up=(0, 0, 1)), fe)
        for t in (-1, 1):
            k.add(geo.box('oreille', (s * (LX + .024), t * .15, .110), (.018, .022, .008), .003, 1), fe)
            k.add(geo.sweep('goujon', [(s * (LX + .024), t * .15, .10), (s * (LX + .024), t * .15, .165)], .0070, 7), fe)
    # le sable, tassé, creusé autour du visage
    g = np.zeros((15, 19, 3))
    for i, x in enumerate(np.linspace(-LX + .008, LX - .008, 15)):
        for j, y in enumerate(np.linspace(-LY + .008, LY - .008, 19)):
            d = math.hypot(x / .110, y / .165)
            g[i, j] = (x, y, .128 - .034 * math.exp(-max(0, d - .75) ** 2 * 6) + .004 * math.sin(x * 60 + y * 41))
    k.add(geo.grid('sable', g), sa)
    # le masque, face au ciel
    m = mask()
    c = sum((v.co for v in m.data.vertices), m.data.vertices[0].co * 0) / len(m.data.vertices)
    rot = geo.R('X', -90)
    k.add(geo.xf(geo.xf(m, geo.M4(np.eye(3), (-c.x, -c.y, -c.z))), geo.M4(rot * 1.18, (0, 0, .120))), fo, keep=True)
    # le chenal de coulée et deux gouttes
    k.add(geo.sweep('chenal', geo.smooth_path([(.015, .150, .108), (.030, .200, .112), (.022, .262, .128)], 10), [.012] * 9 + [.018], 7), fo)
    for x, y, r in ((.13, .21, .014), (-.14, -.20, .011), (.12, -.17, .008)):
        k.add(geo.xf(geo.lathe('goutte', [(.0005, .008), (r * .7, .006), (r, 0)], 9), geo.M4(np.eye(3), (x, y, .126))), fo)
    # la pince, posée en travers du châssis
    for s in (-1, 1):
        k.add(geo.sweep('pince', geo.smooth_path([(-.31, -.085 + s * .030, .164), (-.12, -.085 + s * .020, .166), (.02, -.085 - s * .002, .172 + s * .006), (.12, -.085 - s * .020, .166), (.27, -.085 - s * .006, .164)], 16), .0068, 7), fe)
    k.add(geo.xf(geo.lathe('axe', [(.0005, .016), (.011, .014), (.011, -.014), (.0005, -.016)], 9), geo.M4(np.eye(3), (.02, -.085, .172))), fe)
    finish(k, quality=78)
