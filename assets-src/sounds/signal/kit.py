"""Stems from Csound, SuperCollider, ChucK and Pure Data, and the few effects that glue them. Stereo arrays, 48 kHz."""
import os
import subprocess as sp
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / 'scripts/sound'))
from meter import RATE, db, loud, peak  # noqa: E402

QUIET = {**os.environ, 'QT_QPA_PLATFORM': 'offscreen', 'QTWEBENGINE_DISABLE_SANDBOX': '1'}


def read(path, channels=2):
    raw = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', str(channels), '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4').reshape(-1, channels).T.astype(float)


def write(path, x):
    sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', str(len(x)), '-i', '-',
            '-c:a', 'pcm_f32le', str(path)], input=x.T.astype('<f4').tobytes(), check=True)


def run(command, folder, env=None):
    done = sp.run(command, cwd=folder, capture_output=True, text=True, timeout=60, env=env)
    if done.returncode:
        raise RuntimeError(f'{command[0]}: {(done.stdout + done.stderr)[-900:]}')


def unit(x):
    return x / max(np.max(abs(x)), 1e-9)


def csound(instrument, seconds, *fields, source=None):
    with TemporaryDirectory() as tmp:
        table = ''
        if source is not None:
            # The grain reader wants one channel, the plate too.
            write(f'{tmp}/in.wav', source.mean(axis=0, keepdims=True))
            table = 'f1 0 0 1 "in.wav" 0 0 1\n'
        Path(tmp, 'cue.sco').write_text(f'{table}i{instrument} 0 {seconds} ' + ' '.join(map(str, fields)) + '\n')
        run(['csound', '-d', '-m0', '-W', '-f', '-o', 'out.wav', str(HERE / 'stems.orc'), 'cue.sco'], tmp)
        x = read(f'{tmp}/out.wav')
    if not np.isfinite(x).all() or np.max(abs(x)) < 1e-6:
        raise ValueError(f'Csound instrument {instrument} is silent or broken: {fields}')
    return unit(x)


def collider(seconds, seed, source=None, **settings):
    with TemporaryDirectory() as tmp:
        env = {**QUIET, 'SIG_OUT': f'{tmp}/out.wav', 'SIG_DUR': str(seconds), 'SIG_SEED': str(seed),
               **{f'SIG_{k}': str(v) for k, v in settings.items()}}
        if source is not None:
            write(f'{tmp}/in.wav', source)
            env['SIG_IN'] = f'{tmp}/in.wav'
        run(['sclang', '-D', str(HERE / 'debris.scd')], tmp, env)
        return unit(read(f'{tmp}/out.wav'))


def chuck(seconds, seed, contact, tune, damp, body, grit=0, hiss=0.):
    with TemporaryDirectory() as tmp:
        for name in ('kit', 'world'):
            Path(tmp, f'{name}.ck').write_text((HERE.parent / f'world/{name}.ck').read_text())
        Path(tmp, 'strike.ck').write_text((HERE / 'strike.ck').read_text())
        args = [seed, 'out.wav', seconds, contact, tune, damp, body, grit, hiss]
        run(['chuck', '--silent', '--srate:48000', ':'.join(['strike.ck', *map(str, args)])], tmp)
        return unit(np.repeat(read(f'{tmp}/out.wav', 1), 2, axis=0))


def tape(x, seed, sag=(4, 60), wow=(3, .6), flutter=30, drive=2, head=6000):
    """Pure Data: the delay line of a tired machine. `sag` ms from start to end pulls the pitch down."""
    frames = x.shape[1]
    ms = frames / 48
    values = {'START': sag[0], 'END': sag[1], 'LENGTH': ms, 'WOWHZ': wow[0], 'WOW': wow[1], 'FLUTTER': flutter,
              'DRIVE': drive, 'HEAD': head, 'WAIT': ms + 40, 'FRAMES': frames, 'SEED': seed}
    patch = (HERE / 'tape.pd').read_text()
    for key in sorted(values, key=len, reverse=True):
        patch = patch.replace(key, f'{values[key]:g}' if key != 'FRAMES' else str(frames))
    with TemporaryDirectory() as tmp:
        write(f'{tmp}/in.wav', x)
        Path(tmp, 'tape.pd').write_text(patch)
        run(['pd', '-nogui', '-batch', '-noaudio', '-r', '48000', 'tape.pd'], tmp)
        return unit(read(f'{tmp}/out.wav'))


def silence(seconds):
    return np.zeros((2, int(seconds * RATE)))


def curve(n, *points):
    """Breakpoints (seconds, value), straight between them."""
    t, v = zip(*points)
    return np.interp(np.arange(n) / RATE, t, v)


def put(mix, stem, at=0., gain=1., pan=0., env=None):
    """Adds a stem. `pan` is a number or breakpoints; it moves the balance, so both sides stay alive."""
    stem = stem[:, :max(0, mix.shape[1] - int(at * RATE))]
    n = stem.shape[1]
    if env:
        stem = stem * curve(n, *env)
    side = curve(n, *pan) if isinstance(pan, (list, tuple)) else np.full(n, float(pan))
    angle = (side + 1) * np.pi / 4
    start = int(at * RATE)
    mix[:, start:start + n] += gain * stem * np.stack([np.cos(angle), np.sin(angle)]) * np.sqrt(2)
    return mix


def tilt(x, low=None, high=None, dips=()):
    """Linear-phase tone: cut below `low` and above `high` Hz, and dips as (centre Hz, octaves, dB)."""
    n = x.shape[1]
    f = np.fft.rfftfreq(n * 2, 1 / RATE)
    shape = np.ones(len(f))
    if low:
        shape *= 1 - np.exp(-(f / low) ** 4)
    if high:
        shape /= np.sqrt(1 + (f / high) ** 6)
    for centre, width, amount in dips:
        shape *= 10 ** (amount / 20 * np.exp(-.5 * (np.log2(np.maximum(f, 1) / centre) / width) ** 2))
    return np.fft.irfft(np.fft.rfft(x, n * 2, axis=1) * shape, n * 2, axis=1)[:, :n]


def room(x, seconds, seed, loss=.0014, aspect=.62, gate=None):
    """Convolution with a steel plate that Csound rings once. `gate` seconds cuts the tail like a noise gate."""
    click = np.zeros((2, int(seconds * RATE)))
    rng = np.random.default_rng(seed)
    click[:, :96] = rng.normal(size=96) * np.hanning(96)
    plate = csound(7, seconds, seconds * .55, loss, aspect, source=click)
    if gate:
        t = np.arange(plate.shape[1]) / RATE
        plate = plate * np.clip((gate - t) / .018, 0, 1) * np.exp(1.2 * np.minimum(t, gate) / gate)
    plate /= np.sqrt((plate ** 2).sum(axis=1, keepdims=True))
    n = x.shape[1]
    size = 1 << (n + plate.shape[1]).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size, axis=1) * np.fft.rfft(plate, size, axis=1), size, axis=1)[:, :n]


def shape(x, attack=1.5, body=1.):
    """Transient shaper: fast against slow level of both sides together. Above 1 lifts, below 1 softens."""
    power = (x ** 2).mean(axis=0)
    def follow(seconds):
        k = np.exp(-np.arange(int(seconds * RATE * 5)) / (seconds * RATE))
        size = 1 << (len(power) + len(k)).bit_length()
        return np.sqrt(np.maximum(np.fft.irfft(np.fft.rfft(power, size) * np.fft.rfft(k / k.sum(), size), size)[:len(power)], 0))
    ratio = np.clip((follow(.002) + 1e-6) / (follow(.05) + 1e-6), .05, 4)
    return x * np.where(ratio > 1, ratio ** (attack - 1), ratio ** (1 - body))


def drive(x, amount):
    return np.tanh(x * amount) / np.tanh(amount)


def loudness(x):
    """Both sides added, as BS.1770 asks. A centred mono file and a stereo file of the same number are equally loud in the game."""
    return loud(*x)


def master(x, path, bitrate='72k', target=-18., ceiling=-2.4, low=30, frame_ms=10):
    """Cut the rumble, round the crests until the level fits below the peak limit, fade the edges, encode, measure again."""
    stereo = len(x) == 2
    if stereo:
        # Low notes in the middle.
        side = tilt(np.array([x[0] - x[1]]), low=170)[0] / 2
        middle = x.mean(axis=0)
        x = np.stack([middle + side, middle - side])
    x = unit(tilt(x, low=low))
    n = x.shape[1]
    edge = np.ones(n)
    edge[:96] = np.sin(np.linspace(0, np.pi / 2, 96)) ** 2
    edge[-1440:] = np.cos(np.linspace(0, np.pi / 2, 1440)) ** 2
    path.parent.mkdir(parents=True, exist_ok=True)
    trim = 0.
    for push in (1.2, 1.7, 2.4, 3.4, 4.8, 6.8, 9.5, 13):
        y = np.tanh(x * push)
        y -= y.mean(axis=1, keepdims=True)
        y = np.pad(y * edge, ((0, 0), (480, 2400)))
        for _ in range(6):
            z = y * 10 ** ((target + trim - loudness(y)) / 20)
            if max(peak(s) for s in z) > ceiling:
                break
            sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', str(len(z)), '-i', '-',
                    '-c:a', 'libopus', '-b:a', bitrate, '-frame_duration', str(frame_ms), str(path)],
                   input=z.T.astype('<f4').tobytes(), check=True)
            got = read(path, len(z))
            level = loudness(got)
            ends = np.max(abs(got[:, [0, -1]]))
            if (abs(level - target) <= .6 and max(peak(s) for s in got) <= -1.5
                    and np.max(abs(got.mean(axis=1))) <= .001 and ends <= .002):
                return got
            trim += .8 * np.clip(target - level, -.6, .6)
    raise ValueError(f'{path.name}: no level fits')
