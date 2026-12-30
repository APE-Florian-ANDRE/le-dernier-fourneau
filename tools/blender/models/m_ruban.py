"""Ruban d'une voie, noué près du poignet droit. Laine claire : le jeu la teint."""
from lib import mats
from lib.bake import Kit, finish
from models.m_commun import knot, tail, turn


def build():
    k = Kit('m_ruban', 512, maxtri=2200)
    la = mats.cloth('ruban', (.62, .60, .56), weave=620, soot=.10, mud=.0, var=.35, rough=.85)
    k.add([turn('tour', .230, .231, .019, 0, 1.03, .0013, seed=1), turn('tour', .238, .2365, .017, 2.6, 1.03, .0024, seed=3)], la)
    k.add(knot('noeud', .2, .234, 1.1), la)
    k.add([tail('pan', .2, .232, .062, .015, 1, .3, .008), tail('pan', .2, .234, .046, .015, -1, 1.8, .008)], la, keep=True, sharp=70)
    finish(k, quality=80)
