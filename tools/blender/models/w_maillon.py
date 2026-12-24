"""Un maillon de la chaîne d'Ilse, grand axe vers le haut, centré sur l'origine : le jeu en répète autant qu'il en faut."""
from lib import geo, mats
from lib.bake import Kit, finish


def build():
    k = Kit('w_maillon', 256)
    k.add(geo.curve_link(.092, .056, .0092, 12, 6), mats.iron('maillon', (.185, .175, .165), rust=.34, wear=1.5, soot=.3, edge=.002, rough=.40), it=0)
    finish(k)
