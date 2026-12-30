"""Bande de lin de la rebouteuse, serrée sur une blessure fermée. Trois tours, un nœud, deux bouts. Avant-bras gauche."""
from lib import mats2
from lib.bake import Kit, finish
from models.m_commun import knot, tail, turn


def build():
    k = Kit('m_bande', 512, maxtri=2600)
    lin = mats2.linen('bande', (.40, .34, .25), soot=.45, blood=.30, mud=.10, band=.010)
    for i in range(4):
        k.add(turn('tour', .150 + i * .0105, .1535 + i * .0105, .0165, i * 1.7, 1.06, .0012 + .0007 * (i % 2), seed=i), lin)
    k.add(knot('noeud', .15, .172), lin)
    k.add([tail('pan', .15, .172, .040, .012, 1, .5), tail('pan', .15, .172, .030, .012, -1, 2.1)], lin, keep=True, sharp=70)
    finish(k, quality=80)
