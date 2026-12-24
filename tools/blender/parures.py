"""Cuit les parures d'arène : blender -b --python parures.py -- [arme...] [parure...] [--fast]
Écrit public/models/parures/<arme>_<parure>_{color,orm[,emit]}.webp, à poser sur le modèle livré. Refuse d'écrire si le dépliage ne correspond plus."""
import importlib
import json
import os
import struct
import sys
import numpy as np
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import bake, parures

ARMS = ('w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_dague', 'w_lance')
args = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')]
arms = [a for a in args if a in ARMS] or ARMS
sets = [a for a in args if a in parures.ALL] or list(parures.ALL)
LIVE = os.path.join(bake.ROOT, 'public', 'models')
DEST = os.path.join(LIVE, 'parures')


def shape(path):
    """Positions et dépliage d'un GLB, tels que le jeu les lit."""
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, raw = json.loads(b[20:20 + n]), b[28 + n:]
    out = []
    at = j['meshes'][0]['primitives'][0]['attributes']
    for k, w in (('POSITION', 3), ('TEXCOORD_0', 2)):
        a = j['accessors'][at[k]]
        v = j['bufferViews'][a['bufferView']]
        out.append(np.frombuffer(raw, np.float32, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w))
    return out


def webp(src, dst, size, nc, q):
    im = bpy.data.images.load(src)
    im.colorspace_settings.name = 'Non-Color' if nc else 'sRGB'
    if im.size[0] > size:
        im.scale(size, size)
    im.file_format = 'WEBP'
    im.save(filepath=dst, quality=q)


bake.OUT = os.path.join(bake.TMP, 'parures')
os.makedirs(DEST, exist_ok=True)
for kind in sets:
    for arm in arms:
        bake.reset()
        parures.ALL[kind]()
        mod = importlib.import_module('models.' + arm)
        importlib.reload(mod)
        mod.build()
        a, b = shape(os.path.join(bake.OUT, arm + '.glb')), shape(os.path.join(LIVE, arm + '.glb'))
        if any(x.shape != y.shape for x, y in zip(a, b)):
            sys.exit(f'{arm} : forme différente, parure non écrite')
        # Le rangement du dépliage peut déplacer un éclat d'un quart de millimètre d'une cuisson à l'autre : invisible. Au-delà, on refuse.
        off = sum(int((np.abs(x - y).max(1) > 1e-3).sum()) for x, y in zip(a, b))
        bake.log(arm, kind, 'sommets déplacés :', off, 'sur', len(a[0]))
        if off > len(a[0]) * .002:
            sys.exit(f'{arm} : dépliage différent, parure non écrite')
        for mode in ('color', 'orm', 'emit'):
            f = os.path.join(bake.TMP, f'{arm}_{mode}.png')
            if mode == 'emit' and kind != 'braise':
                continue
            webp(f, os.path.join(DEST, f'{arm}_{kind}_{mode}.webp'), 2048 if mode == 'color' else 1024, mode == 'orm', 82)
