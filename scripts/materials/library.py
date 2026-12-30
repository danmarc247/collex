"""Writes assets-src/materials/materials.json, and the candidates of candidates.json into each made.json."""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]/'assets-src/materials'
ORDER=('forged','brushed','painted','ceramic','bone','rubber','cloth','oxide','slag','sinew')
source=ROOT/'candidates.json'; candidates=json.loads(source.read_text()) if source.exists() else {}
rows=[]
for name in ORDER:
    file=ROOT/name/'made.json'
    if not file.exists(): continue
    made=json.loads(file.read_text())
    if name in candidates: made.update(candidates[name]); file.write_text(json.dumps(made,indent=2)+'\n')
    rows.append(dict(name=name,folder=name,**{k:made[k] for k in ('tileMetres','reliefMillimetres','metal','normalY')}))
(ROOT/'materials.json').write_text(json.dumps(dict(maps=['grey','roughness','normal','cavity','wear'],size=1024,colourSpace='linear',materials=rows),indent=2)+'\n')
print('ready:',', '.join(r['name'] for r in rows))
