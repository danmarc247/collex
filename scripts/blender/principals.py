"""The bosses whose paint is not wholly in maps (those: boss.py). `node scripts/forge-principals.mjs` runs this file and packs the result; add an id to build one body.
principals_bench.py holds the tools, one file per boss its body. README.md in this folder explains the bench.
"""
from pathlib import Path
exec(Path(__file__).with_name('principals_bench.py').read_text())
BODIES=dict(ochre='boss_01_ochre_sovereign',leviathan='boss_02_cobalt_leviathan',dreadnought='boss_03_chrome_dreadnought',
    wraith='boss_05_masked_wraith',sovereign='boss_06_pale_sovereign')
for name in BODIES:
    if (here/f'principals_{name}.py').exists(): exec((here/f'principals_{name}.py').read_text())
publish({key:globals()[name] for name,key in BODIES.items() if name in globals()})
