"""Render the broken-signal cues. From the repository root: python3 -B assets-src/sounds/signal/render.py [cue ...]"""
import sys
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True
import bank  # noqa: E402
import breaks  # noqa: E402
import faults  # noqa: E402
from kit import ROOT, db, loudness, master, peak  # noqa: E402

CUES = {**breaks.CUES, **faults.CUES, **bank.CUES}
OUT = ROOT / 'public/assets/sounds'


def one(job):
    name, take = job
    group, _, score = CUES[name][:3]
    path = OUT / group / f'{name}_{take}.ogg'
    x = master(score(take), path, **(CUES[name][3] if len(CUES[name]) > 3 else {}))
    return f'{path.name:28} {x.shape[1] / 48000:.3f} s {loudness(x):6.2f} LUFS {max(peak(s) for s in x):6.2f} dBTP {path.stat().st_size:6} bytes'


def main():
    names = sys.argv[1:] or list(CUES)
    jobs = [(name, take) for name in names for take in range(1, CUES[name][1] + 1)]
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(one, jobs):
            print(line, flush=True)


if __name__ == '__main__':
    main()
