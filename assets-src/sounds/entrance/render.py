"""Entrance sounds of the bosses.

  python3 -B assets-src/sounds/entrance/render.py               the chosen version of every boss, into public/assets
  python3 -B assets-src/sounds/entrance/render.py --all DIR ... every version, into DIR, to compare them
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from shell import k
import sector1
import sector2
import sector3
import sector4
import sector5

# The chosen version of each boss, and why: README.md.
CHOSEN = {'entrance_auditor': 1, 'entrance_arbiter': 2, 'entrance_regulator': 0, 'entrance_coral': 0,
          'entrance_weaver': 0, 'entrance_pale': 2}
SCORES = {**sector1.CUES, **sector2.CUES, **sector3.CUES, **sector4.CUES, **sector5.CUES}
TAKES = 3


def one(job):
    name, take, path = job
    # Each boss has numbers of its own for chance, which stay when another boss is added.
    seed = 101 + 37 * list(SCORES).index(name) + 7 * take
    x = k.master(SCORES[name](seed, take), path, bitrate='112k', low=26)
    return (f'{path.name:28} {x.shape[1] / k.RATE:.3f} s {k.loudness(x):6.2f} LUFS '
            f'{max(k.peak(s) for s in x):6.2f} dBTP {path.stat().st_size:6} bytes')


def main():
    args = sys.argv[1:]
    if args[:1] == ['--all']:
        folder, names = Path(args[1]), args[2:] or list(SCORES)
        jobs = [(n, t, folder / f'{n}_{"abc"[t]}.ogg') for n in names for t in range(TAKES)]
    else:
        folder = k.ROOT / 'public/assets/sounds/entrance'
        jobs = [(n, CHOSEN[n], folder / f'{n}_1.ogg') for n in args or list(SCORES)]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(one, jobs):
            print(line, flush=True)


if __name__ == '__main__':
    main()
