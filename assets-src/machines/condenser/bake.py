"""Generate the masters locally and pack integer mm coordinates, preserving sharp edges."""
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
tool = (Path.home() / ".agents/skills/ailab-assets").resolve().parents[1] / "ailab.py"
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
kit = {}
for name in ("impeller", "lens", "comb", "astrolabe", "drain", "reel", "drawer", "cells", "tubes", "shutter", "prism", "gauge", "paper", "switchboard", "synapse", "escapement"):
    src = here / "escapement.scad"
    if name != "escapement":
        src = out / (name + ".scad")
        src.write_text((here / "shells.scad").read_text() + name + "();\n")
    job = out / name
    subprocess.run([sys.executable, "-B", str(tool), "geometry", "run", "openscad",
                    str(job), "--input", str(src)], check=True)
    corners, faces = {}, []
    for line in (job / "part.stl").read_text().splitlines():
        if line.strip().startswith("vertex "):
            point = tuple(round(float(c)*10) for c in line.split()[1:])
            faces.append(corners.setdefault(point, len(corners)))
    assert faces and len(faces) % 3 == 0
    kit[name] = {"v": [n for point in corners for n in point], "f": faces}
target = here.parents[2] / "src/game/view/level/props/castings.kit"
target.write_text(json.dumps(kit, separators=(",", ":"))+"\n")
