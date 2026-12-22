"""blender -b --python build.py -- <modèle> [--fast]"""
import importlib
import os
import sys
import traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import bake
for n in [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')]:
    try:
        bake.reset()
        importlib.import_module('models.' + n).build()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
