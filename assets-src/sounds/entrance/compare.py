"""Numbers and pictures to choose a version by. It does not replace listening.

  python3 -B assets-src/sounds/entrance/compare.py FOLDER [--mix MIX_FOLDER]

rise    seconds of the wind-up that are heard (within 30 dB of the loudest 10 ms)
hit     level of the first 0.12 s of the blow above the 0.12 s before it
sub     share of the energy below 80 Hz in the first 0.5 s of the blow
tail    level 1.2 s after the blow, below its loudest 10 ms
width   level of the sides against the middle above 200 Hz
move    how far the balance wanders between left and right after the blow
rich    octaves that carry the sound (entropy of 27 bands)
pairs   at the end: how far two sounds are apart, colour (dB between the 27 bands over 1.4 s after the blow)
        and course (dB between their levels every 50 ms, from the first sound to 2.4 s)
over    quietest and median octave of the first second of the blow over the ambience, in the mix of the game
"""
import subprocess as sp
import sys
from pathlib import Path

from shell import HIT, k, np
from rank import MEL  # noqa: E402

PAD = .01


def level(x, a, b):
    part = x[:, int(max(0, a) * k.RATE):int(b * k.RATE)]
    return float(k.db((part ** 2).mean()))


def spectrum(x, a, b, edges):
    part = x[:, int(a * k.RATE):int(b * k.RATE)]
    part = part * np.hanning(part.shape[1])
    f = np.fft.rfftfreq(part.shape[1], 1 / k.RATE)
    return np.histogram(f, edges, weights=(abs(np.fft.rfft(part, axis=1)) ** 2).sum(axis=0))[0]


def numbers(x, mix=None):
    hit = HIT + PAD
    hop = k.RATE // 100
    n = x.shape[1] // hop
    env = k.db((x[:, :n * hop] ** 2).reshape(2, n, hop).mean(axis=(0, 2)))
    top = env.max()
    rise = np.sum(env[:int(hit * 100)] > top - 30) / 100
    whole = spectrum(x, hit, hit + .5, [20, 80, 20000])
    middle, side = x.mean(axis=0, keepdims=True), (x[:1] - x[1:]) / 2
    after = slice(int(hit * k.RATE), None)
    sides = [k.tilt(np.repeat(s, 2, 0), low=200)[:, after] for s in (middle, side)]
    balance = [k.db((c ** 2).mean()) for c in (x[0], x[1])]
    bal = [level(x[:1], t, t + .15) - level(x[1:], t, t + .15) for t in np.arange(hit, 2.4, .15)]
    share = spectrum(x, 0, x.shape[1] / k.RATE, MEL)
    share = share / share.sum()
    out = {'rise': rise, 'hit': level(x, hit, hit + .12) - level(x, hit - .12, hit), 'sub': whole[0] / whole.sum(),
           'tail': env[int((hit + 1.2) * 100)] - top, 'width': level(sides[1], 0, 2) - level(sides[0], 0, 2),
           'move': float(np.std(bal)), 'rich': float(-(share * np.log2(share + 1e-12)).sum()), 'lean': balance[0] - balance[1]}
    if mix:
        both, bed = [np.fromfile(f'{mix}.{part}.f32', '<f4').reshape(-1, 2).T.astype(float) for part in ('mix', 'bed')]
        octaves = 44 * 2. ** np.arange(9)
        start = 6.7 + hit
        gap = k.db(spectrum(both - bed, start, start + 1, octaves)) - k.db(spectrum(bed, start, start + 1, octaves))
        out['over'] = (float(gap.min()), float(np.median(gap)))
        out['ducked'] = k.loudness(bed[:, 7 * k.RATE:int(9.9 * k.RATE)]) - k.loudness(bed[:, 3 * k.RATE:6 * k.RATE])
    return out


def apart(a, b):
    hit = HIT + PAD
    colour, course = [], []
    for x in (a, b):
        bands = k.db(spectrum(x, hit, hit + 1.4, MEL) + 1e-9)
        colour.append(np.maximum(bands - bands.max(), -45))
        steps = np.array([level(x, t, t + .05) for t in np.arange(0, 2.4, .05)])
        course.append(np.maximum(steps - steps.max(), -45))
    return tuple(float(np.sqrt(np.mean((v[0] - v[1]) ** 2))) for v in (colour, course))


def picture(files, path):
    """One row per version: frequency over time (47 Hz to 18.8 kHz, 70 dB), the hit marked."""
    rows = []
    for x in files:
        m = np.pad(x.mean(axis=0), (1024, 1024))
        at = np.linspace(0, 3 * k.RATE, 900, dtype=int)
        frames = np.stack([np.pad(m[a:a + 2048], (0, max(0, 2048 - len(m[a:a + 2048])))) for a in at]) * np.hanning(2048)
        s = k.db(abs(np.fft.rfft(frames, axis=1)) ** 2)
        s = np.clip((s - s.max() + 70) / 70, 0, 1)[:, np.geomspace(800, 2, 170).astype(int)].T
        rgb = np.stack([255 * s ** 1.5, 190 * s ** 2.2, 60 + 150 * s * (1 - s) * 2], axis=2)
        rgb[:, int(900 * (HIT + PAD) / 3)] = 255
        rows += [rgb, np.full((6, 900, 3), 30.)]
    image = np.vstack(rows).astype('u1')
    sp.run(['convert', '-size', f'900x{len(image)}', '-depth', '8', 'rgb:-', str(path)], input=image.tobytes(), check=True)


def main():
    folder = Path(sys.argv[1])
    mixes = Path(sys.argv[sys.argv.index('--mix') + 1]) if '--mix' in sys.argv else None
    files = sorted(folder.glob('*.ogg'))
    sounds = [k.read(f) for f in files]
    for f, x in zip(files, sounds):
        row = numbers(x, mixes / f.name if mixes and (mixes / f'{f.name}.mix.f32').exists() else None)
        text = '  '.join(f'{key} ' + ('/'.join(f'{v:.1f}' for v in val) if isinstance(val, tuple) else f'{val:.2f}')
                         for key, val in row.items())
        print(f'{f.name:28} {text}')
    for i, f in enumerate(files):
        others = [(apart(x, sounds[i]), g) for x, g in zip(sounds, files) if g.stem.rsplit('_', 1)[0] != f.stem.rsplit('_', 1)[0]]
        if others:
            (colour, course), g = min(others, key=lambda o: sum(o[0]))
            print(f'{f.name:28} nearest {g.name:28} colour {colour:.1f} dB  course {course:.1f} dB')
    picture(sounds, folder / 'versions.png')


if __name__ == '__main__':
    main()
