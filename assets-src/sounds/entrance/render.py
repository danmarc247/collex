"""Entrance sounds of the bosses.

  python3 -B assets-src/sounds/entrance/render.py               the chosen version of every boss, into public/assets
  python3 -B assets-src/sounds/entrance/render.py --all DIR ... every version, into DIR, to compare them
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from shell import k
import sector1

# The chosen version of each boss, and why: README.md.
CHOSEN = {'entrance_auditor': 1}
SCORES = {**sector1.CUES}
TAKES = 3


def one(job):
    name, take, path = job
    # Each boss has numbers of its own for chance, so nothing repeats between two of them.
    seed = 101 + 37 * sorted(SCORES).index(name) + 7 * take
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
