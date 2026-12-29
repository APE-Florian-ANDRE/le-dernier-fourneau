"""Lampe de mineur, pendue à un manche de pioche cassé et planté dans la neige. 1,2 m. Sa flamme est posée par le jeu, qui la fait faiblir ou reprendre."""
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array
#: Milieu du verre : le même pour les deux lampes, `voyageurs/objets.ts` y met la flamme.
C = (0, -.17, .80)


def crook(k, fe, top):
    """Le crochet qui tient la lampe, et son anneau."""
    k.add(geo.sweep('crochet', geo.smooth_path([(0, -.018, top - .10), (0, -.030, top - .02), (0, -.10, top + .015), (0, -.165, top - .01), (0, -.172, top - .055), (0, -.150, top - .070)], 20), .0062, 7), fe)
    a = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([np.cos(a) * .026, C[1] + 0 * a, top - .078 + np.sin(a) * .026], 1), .0045, 6, closed=True), fe)


def build():
    k = Kit('p_lampe_mine', 512, maxtri=3000)
    bo = mats.wood('manche', (.165, .100, .052), soot=.5, wear=.9, mud=.4, edge=.004)
    fe = mats.iron('ferrure', (.125, .118, .110), rust=.55, wear=1.0, soot=.5, edge=.003)
    la = mats.bronze('laiton', (.36, .22, .10), patina=.55, wear=1.0, soot=.6, edge=.003)
    to = mats2.linen('chiffon', (.30, .24, .16), soot=.5, blood=0, band=.03)
    # un manche cassé net à mi-longueur : la cassure est en haut, en éclats
    p = geo.smooth_path([(.035, .03, -.22), (.012, .008, .40), (0, 0, 1.06)], 14)
    k.add(geo.sweep('manche', p, np.interp(np.linspace(0, 1, 14), [0, .7, 1], [.024, .021, .023]), 10, (1, 1.25)), bo)
    for x, y, h in ((-.008, .006, .085), (.009, -.004, .055), (.002, .014, .110)):
        k.add(geo.sweep('eclat', [(x, y, 1.03), (x * 1.3, y * 1.2, 1.06 + h * .5), (x * 1.8, y * 1.6, 1.05 + h)], [.012, .009, .001], 5), bo, it=0)
    k.add(geo.xf(geo.lathe('bague', [(.027, -.016), (.030, -.012), (.030, .012), (.027, .016)], 12, cap=(False, False)), geo.M4(np.eye(3), (0, 0, .955))), fe)
    crook(k, fe, 1.03)
    # la lampe : réservoir de laiton, quatre tiges, chapeau à ouïes
    T = geo.M4(np.eye(3), (0, C[1], 0))
    k.add(geo.xf(geo.lathe('reservoir', [(.0005, .655), (.052, .655), (.060, .664), (.060, .712), (.054, .722), (.040, .728), (.0005, .728)], 20), T), la)
    k.add(geo.xf(geo.lathe('chapeau', [(.0005, .874), (.056, .874), (.060, .880), (.056, .892), (.036, .905), (.034, .926), (.040, .930), (.018, .944), (.0005, .946)], 20), T), la)
    for i in range(4):
        a = i * np.pi / 2 + .4
        x, y = np.cos(a) * .052, C[1] + np.sin(a) * .052
        k.add(geo.sweep('tige', [(x, y, .715), (x, y, .884)], .0042, 6), fe)
    a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
    k.add(geo.sweep('cercle', np.stack([np.cos(a) * .054, C[1] + np.sin(a) * .054, .80 + 0 * a], 1), .0032, 5, closed=True), fe)
    # un chiffon noué sous la bague
    a = np.linspace(0, 2 * np.pi, 15)
    for i in range(2):
        k.add(geo.sweep('tour', np.stack([np.cos(a) * .029, np.sin(a) * .033, .86 + i * .018 + .004 * np.sin(a + i)], 1), [.008] * 15, 6, (1, 1.2)), to)
    q = geo.smooth_path([(.028, .005, .862), (.056, .012, .835), (.060, .018, .765), (.050, .014, .705)], 12)
    k.add(geo.sweep('bout', q, np.interp(np.linspace(0, 1, 12), [0, .2, 1], [.008, .015, .019]), 6, (1.2, .22), up=(0, 1, 0)), to)
    finish(k, quality=78)
