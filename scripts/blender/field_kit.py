"""Run blender -b -t 4 -P scripts/blender/field_kit.py."""
from pathlib import Path
exec(Path(__file__).with_name('workshop.py').read_text())
exec(Path(__file__).with_name('soft.py').read_text())
porcelain=paint('Glaze','c1c1b6',.37,.11)
patina=paint('Verdigris','385956',.56,.54)
paper=paint('Drafting stock','d5cab2',.84,.01)
exec((Path(__file__).with_name('electrics.py')).read_text())
exec((Path(__file__).with_name('proving.py')).read_text())
exec((Path(__file__).with_name('architecture.py')).read_text())
exec((Path(__file__).with_name('hazards.py')).read_text())
exec((Path(__file__).with_name('small_parts.py')).read_text())
exec((Path(__file__).with_name('signals.py')).read_text())
exec((Path(__file__).with_name('export_kit.py')).read_text())
