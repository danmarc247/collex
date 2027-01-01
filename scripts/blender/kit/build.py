"""Builds parts of foundry.kit. From the checkout root:

blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/build.py -- <file>... [--only name,name] [--drop name,name] [--kit other.kit]
"""
import importlib
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bench  # noqa: E402
import pack  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]


def option(name):
    if name not in args:
        return None
    i = args.index(name)
    value = args[i + 1]
    del args[i:i + 2]
    return value


only, drop, kit = option('--only'), option('--drop'), option('--kit')
for file in args:
    importlib.import_module(file)
names = only.split(',') if only else list(bench.MODELS)
built = {}
for name in names:
    pack.fit(name, bench.MODELS[name])
    # Only remove down-facing polygons at y=0 for objects that actually sit on the floor.
    grounded = name not in bench.SUSPENDED
    built[name] = pack.entries(bench.MODELS[name], grounded=grounded)
    print('%-26s %5d triangles' % (name, sum(len(e[2]) // 3 for e in built[name])))
pack.write(built, drop.split(',') if drop else (), kit=Path(kit) if kit else pack.KIT)
