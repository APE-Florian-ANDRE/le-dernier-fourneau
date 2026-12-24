"""Le corbeau de a_corbeau, ailes ouvertes. Clip : vol battu, en boucle."""
import math
import numpy as np
from lib import geo, body
from lib.bake import Kit, finish
from lib.clips import write_all
from lib.rig import Skel
from lib.sdf import Solid, decimate, push
from lib.solve import about, rx
from models.a_corbeau import beak, eyes, matter, plume, torso

A = np.array


def build():
    S = Skel()
    S.H = 1.0
    S.add('corps', None, (0, .05, .185), (0, -.10, .19), .06)
    for n, sx in (('l', 1), ('r', -1)):
        S.add('bras_' + n, 'corps', (sx * .035, -.050, .212), (sx * .200, -.085, .212), .03)
        S.add('main_' + n, 'bras_' + n, (sx * .200, -.085, .212), (sx * .440, -.010, .212), .03)
    k = Kit('a_corbeau_vol', 512, S)
    noir, bec = matter()
    ob, head, w, R = torso(0)
    k.add(ob, noir, 'corps', keep=True)
    k.add(beak(head), bec, 'corps', keep=True)
    eyes(k, head, bec, 'corps')
    for i in range(9):
        q = (i - 4) / 4
        k.add(plume((.012 * q, .110, .177), (.42 * q, 1, 0), .165 - .020 * abs(q), .0150, bow=.02), noir, 'corps', keep=True)
    for n, sx in (('l', 1), ('r', -1)):
        a, b = S.b['bras_' + n].head, S.b['main_' + n].head
        so = Solid((min(0, sx * .34), -.15, .17), (max(0, sx * .34), .06, .25), .0042)
        so.chain([(a, .026), (b, .015)], .02, flat=((0, 0, 1), .55))
        so.ell(a * .5 + b * .5 + A([0, .035, -.002]), (.095, .048, .0075), .015)
        ar = so.mesh('bras')
        push(ar, lambda P, N: .0014 * body.NZ.ridge(P * A([1.6, .6, 1], np.float32), 60))
        decimate(ar, 240)
        geo.axisuv(ar, a, b, .03)
        k.add(ar, noir, 'bras_' + n)
        mn = geo.sweep('main', [b, b + A([sx * .05, .004, 0]), b + A([sx * .10, .022, 0])], [.015, .012, .005], 7, (.5, 1), up=(0, 0, 1))
        k.add(mn, noir, 'main_' + n, keep=True)
        for i in range(8):
            q = i / 7
            k.add(plume(a + (b - a) * (.10 + .90 * q) + A([0, .010, -.002 - .0006 * i]), (sx * (.04 + .16 * q), 1, 0), .150 + .012 * q, .0150, bow=.04), noir, 'bras_' + n, keep=True)
        for i in range(9):  # rémiges : éventail, doigts écartés au bout
            q = i / 8
            an = math.radians(76 - 66 * q)
            k.add(plume(b + A([sx * .100 * q, .022 * q + .004, -.002 - .0006 * i]), (sx * math.cos(an), math.sin(an), 0), .165 + .085 * math.sin(math.pi * (.25 + .5 * q)), .0145 - .0025 * q, bow=.03), noir, 'main_' + n, keep=True)
    J = {n: b.head for n, b in S.b.items()}

    def vol(t):
        a = t / .44 * 2 * math.pi
        D = {'corps': about(J['corps'], rx((2 * math.sin(a), 0, 0)), (0, 0, -.022 * math.sin(a)))}
        for n, sx in (('l', 1), ('r', -1)):
            up = 8 + 40 * math.sin(a)            # l'aile s'abaisse tendue, remonte pliée
            fold = 26 * max(0, math.cos(a))
            D['bras_' + n] = D['corps'] @ about(J['bras_' + n], rx((0, -sx * up, 0)) @ rx((-10 * math.cos(a), 0, 0)))
            D['main_' + n] = D['bras_' + n] @ about(J['main_' + n], rx((0, -sx * (20 * math.sin(a - .9) - fold * .5), -sx * fold)))
        return D
    finish(k, lambda arm: write_all(arm, S, {'Fly': (.44, vol, True)}))
