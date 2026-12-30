"""Builds the bosses that carry maps of their own (boss_bench.py). One module per body, named in BODIES.

    blender -b -t 6 --python-exit-code 1 -P scripts/blender/boss.py -- colossus [--mesh] [--master]

Writes to ~/.cache/collex/boss/<key>/; `node scripts/forge-boss.mjs <key>` packs it for the game.
"""
import importlib
import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from boss_bench import made, master  # noqa: E402

BODIES = {"colossus": "boss_colossus", "wraith": "boss_wraith"}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    for name in [a for a in args if not a.startswith("--")]:
        body = importlib.import_module(BODIES[name])
        bpy.ops.wm.read_factory_settings(use_empty=True)
        boss = body.build()
        if "--master" in args:
            master(boss)
        else:
            made(boss, body.SHRINK, body.DETAIL, maps="--mesh" not in args)
