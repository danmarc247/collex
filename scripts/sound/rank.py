"""Rank the recorded cues by how weak they are, and list the nearest neighbour of each. Numbers only, no judgement by ear.

  python3 -B scripts/sound/rank.py            table of every cue, weakest first
  python3 -B scripts/sound/rank.py NAME...    only these cues, in the order given

Weakness adds up five faults, each 0 to 1 against the median and the best tenth of the cues with the same job:
short (time within 30 dB of the peak), thin (share below 180 Hz), dry (energy 120 ms and more after the peak),
narrow (how few octaves carry the sound) and alike (distance to the nearest cue that plays in the same Zone).
"""
import json
import re
import subprocess as sp
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from meter import RATE, db, decode

HOP = 480
MEL = np.geomspace(45, 16000, 27)


def table():
    return json.loads(sp.check_output(['node', '--input-type=module', '-e',
        "import {SAMPLES} from './src/engine/audio/samples/manifest.ts';console.log(JSON.stringify(SAMPLES))"]))


def job(name, group):
    """Cues with the same job are measured against each other."""
    if group == 'enemy':
        return next(r for r in ('move', 'aggro', 'telegraph', 'hurt', 'death') if r in name)
    if group == 'hit':
        return 'hit'
    return 'action' if group in ('swing', 'shot', 'guard', 'blast') else group


def mono(path):
    channels = 2 if b'OpusHead\x01\x02' in path.read_bytes()[:128] else 1
    return decode(path).reshape(-1, channels).mean(axis=1)


def picture(x):
    """Level per band and 10 ms, in dB below the loudest cell: what two cues are compared by."""
    x = np.pad(x, (512, 1024))
    frames = np.lib.stride_tricks.sliding_window_view(x, 1024)[::HOP]
    power = abs(np.fft.rfft(frames * np.hanning(1024), axis=1)) ** 2
    edges = np.searchsorted(np.fft.rfftfreq(1024, 1 / RATE), MEL)
    cells = np.stack([power[:, a:max(b, a + 1)].sum(axis=1) for a, b in zip(edges, edges[1:])], axis=1)
    start = int(np.argmax(cells.sum(axis=1) > cells.sum(axis=1).max() * 1e-3))
    cells = db(cells[start:start + 60])
    return np.pad(np.maximum(cells - cells.max(), -60), ((0, 60 - len(cells)), (0, 0)), constant_values=-60)


def measure(paths):
    out = []
    for path in paths:
        x = mono(path)
        level = np.convolve(x * x, np.ones(480) / 480, 'same')
        loudest = int(np.argmax(level))
        heard = np.flatnonzero(level > level.max() * 1e-3)
        power = abs(np.fft.rfft(x)) ** 2
        f = np.fft.rfftfreq(len(x), 1 / RATE)
        octaves = np.histogram(f, 31.25 * 2 ** (np.arange(11) - .5), weights=power)[0] / power.sum()
        out.append([(heard[-1] - heard[0]) / RATE, db(power[f < 180].sum() / power.sum()),
                    db((x[loudest + 5760:] ** 2).sum() / (x * x).sum()),
                    1 / (octaves ** 2).sum()])
    return np.mean(out, axis=0), np.mean([picture(mono(p)) for p in paths], axis=0)


def main():
    cues = table()
    snake = lambda name: re.sub('[A-Z]', lambda m: '_' + m[0].lower(), name)
    files = {n: [Path(f"public/assets/sounds/{d['group']}/{snake(n)}_{i + 1}.ogg") for i in range(d['variants'])]
             for n, d in cues.items()}
    with ThreadPoolExecutor(4) as pool:
        found = dict(zip(files, pool.map(measure, files.values())))
    rows = []
    for name, (values, image) in found.items():
        same = lambda other: 'core' in (cues[other]['scope'], cues[name]['scope']) or \
            cues[other]['scope'] == cues[name]['scope']
        near, distance = min(((o, np.sqrt(((image - i) ** 2).mean())) for o, (_, i) in found.items()
                              if o != name and same(o)), key=lambda pair: pair[1])
        rows.append((name, job(name, cues[name]['group']), [*values, distance], near))
    faults = {}
    for role in {r[1] for r in rows}:
        block = np.array([r[2] for r in rows if r[1] == role])
        best, middle = np.quantile(block, .9, axis=0), np.median(block, axis=0)
        for r in rows:
            if r[1] == role:
                faults[r[0]] = np.clip((best - r[2]) / np.maximum(2 * (best - middle), 1e-6), 0, 1)
    if sys.argv[1:]:
        rows = [r for n in sys.argv[1:] for r in rows if r[0] == n]
    else:
        rows.sort(key=lambda r: -faults[r[0]].sum())
    print('cue                              job        weak | seconds  low dB  tail dB octaves nearest dB | faults: short thin dry narrow alike')
    for name, role, v, near in rows:
        print(f"{name:32} {role:10} {faults[name].sum():.2f} | {v[0]:6.3f} {v[1]:8.1f} {v[2]:8.1f} {v[3]:6.1f} {v[4]:6.1f} {near:30} | "
              + ' '.join(f'{x:.2f}' for x in faults[name]))


if __name__ == '__main__':
    main()
