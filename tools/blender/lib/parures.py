"""Parures d'arène : les mêmes armes, au même gabarit, dans d'autres matières. Seules les fonctions de matière changent ; formes et dépliages restent ceux du modèle."""
from . import mats, mats2, mats3
from .nodes import G

IRON, BRONZE, LEATHER, WOOD, BLADE, ROPE, HORN, LINEN = mats.iron, mats.bronze, mats.leather, mats.wood, mats3.blade, mats2.rope, mats2.horn, mats2.linen


def scorie(name, heat=1.0, wide=False):
    """Fonte noire fendue : la braise affleure au fond des fissures."""
    g = G(name)
    n1, n2, n3 = g.noise(13, 5, 0.6), g.noise(70, 5, 0.65), g.noise(300, 3)
    # Sur une grande plaque, des fentes rares et longues ; un réseau serré ferait un carrelage.
    c = g.voro(9 if wide else 34, 'DISTANCE_TO_EDGE', g.warp(g.P, 0.05 if wide else 0.016, 14 if wide else 34))
    f = g.voro(24 if wide else 95, 'DISTANCE_TO_EDGE', g.warp(g.P, 0.02 if wide else 0.006, 30 if wide else 80))
    where = (g.noise(4.5, 5, 0.6) if wide else n1).step(0.46, 0.62)
    if wide:
        c, f = c * 2.6, f * 2.2
    vein = (c.step(0.050, 0.006)).max(f.step(0.045, 0.0) * 0.45) * where
    core = c.step(0.022, 0.0) * where
    col = g.mix((0.012, 0.011, 0.012), (0.055, 0.050, 0.050), n2.step(0.35, 0.7))
    e = (g.edge(0.0015) * (n2 + 0.3)).step(0.15, 0.6)
    col = g.mix(col, (0.30, 0.27, 0.25), e * 0.7)
    col = g.mix(col, (0.10, 0.018, 0.005), vein)
    r = g.lerp(n2 * 0.25 + 0.34, 0.9, vein)
    met = 1 - vein * 0.9
    h = n2 * 0.0006 + n3 * 0.0002 - vein * 0.0011
    glow = g.mix((0.55, 0.045, 0.004), (1.0, 0.30, 0.045), core)
    return g.finish(col, r, met, h, bevel=0.0015, emit=g.mulc(glow, g.grey(vein * (n2 * 0.6 + 0.5) * heat)))


def _set(iron, bronze, leather, wood, blade, rope, horn, linen):
    mats.iron, mats.bronze, mats.leather, mats.wood = iron, bronze, leather, wood
    mats3.blade, mats2.rope, mats2.horn, mats2.linen = blade, rope, horn, linen


def bleui():
    """Acier passé au feu jusqu'au bleu, laiton clair, cuir noir."""
    _set(lambda n, *_, **k: IRON(n, (.050, .064, .100), rust=.0, wear=.8, soot=.25, pits=.3, edge=k.get('edge', .002), rough=.34),
         lambda n, *_, **k: BRONZE(n, (.66, .46, .17), patina=.0, soot=.2, edge=k.get('edge', .0015)),
         lambda n, *_, **k: LEATHER(n, (.020, .021, .028), wear=.45, soot=.25, mud=0, crack=.3, edge=k.get('edge', .0015), rough=.46, grain=k.get('grain', .5)),
         lambda n, *_, **k: WOOD(n, (.045, .038, .038), wear=.4, soot=.2, plank=k.get('plank', 0), edge=k.get('edge', .003), rough=.42),
         lambda n, *_, **k: BLADE(n, (.105, .145, .235), rough=.20, stain=.05, rust=.0),
         lambda n, *_, **k: ROPE(n, (.050, .070, .125), turns=k.get('turns', 70), soot=.2),
         lambda n, *_, **k: HORN(n, (.034, .042, .062), soot=0, mud=0),
         lambda n, *_, **k: LINEN(n, (.050, .072, .140), soot=.3, blood=0, mud=0, band=k.get('band', .035)))


def airain():
    """Le bronze des cloches, sorti du moule, serti de fer noir."""
    _set(lambda n, *_, **k: BRONZE(n, (.50, .265, .092), patina=.36, soot=.3, edge=k.get('edge', .002)),
         lambda n, *_, **k: IRON(n, (.050, .047, .046), rust=.05, wear=.9, soot=.3, edge=k.get('edge', .0015), rough=.40),
         lambda n, *_, **k: LEATHER(n, (.115, .018, .014), wear=.5, soot=.3, mud=0, crack=.3, edge=k.get('edge', .0015), rough=.48, grain=k.get('grain', .5)),
         lambda n, *_, **k: WOOD(n, (.085, .030, .016), wear=.5, soot=.3, plank=k.get('plank', 0), edge=k.get('edge', .003), rough=.44),
         lambda n, *_, **k: BLADE(n, (.54, .31, .115), rough=.22, stain=.10, rust=.0),
         lambda n, *_, **k: ROPE(n, (.48, .30, .10), turns=k.get('turns', 70), soot=.25),
         lambda n, *_, **k: HORN(n, (.16, .075, .030), soot=0, mud=0),
         lambda n, *_, **k: LINEN(n, (.32, .035, .025), soot=.3, blood=0, mud=0, band=k.get('band', .035)))


def braise():
    """Scorie noire où le feu couve encore."""
    _set(lambda n, *_, **k: scorie(n, 1.0, n in ('tole', 'cercle')),
         lambda n, *_, **k: IRON(n, (.060, .054, .052), rust=.0, wear=1.0, soot=.4, edge=k.get('edge', .0015), rough=.38),
         lambda n, *_, **k: LEATHER(n, (.024, .017, .015), wear=.4, soot=.4, mud=0, crack=.6, edge=k.get('edge', .0015), rough=.55, grain=k.get('grain', .5)),
         lambda n, *_, **k: WOOD(n, (.026, .020, .018), wear=.5, soot=.5, plank=k.get('plank', 0), edge=k.get('edge', .003), rough=.6),
         lambda n, *_, **k: scorie(n, 1.1),
         lambda n, *_, **k: ROPE(n, (.30, .070, .020), turns=k.get('turns', 70), soot=.4),
         lambda n, *_, **k: scorie(n, .9),
         lambda n, *_, **k: LINEN(n, (.20, .035, .015), soot=.5, blood=0, mud=0, band=k.get('band', .035)))


ALL = dict(bleui=bleui, airain=airain, braise=braise)
