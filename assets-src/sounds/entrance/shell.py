"""What all entrance sounds share: the kit of ../signal, the beat of the pose, and rooms that swell and stop.

Every sound begins with the name (0.7 s into the entrance) and hits at HIT, when the boss hits its pose
(ENTRANCE in src/game/game/bossEntrance/timeline.ts: 1.15 - 0.7).
"""
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'signal'))
import kit as k  # noqa: E402
import numpy as np  # noqa: E402

HIT = .45
LENGTH = 2.9


def swell(source, seed, seconds=HIT, loss=.002, aspect=.5, low=120):
    """The room of the blow played backwards, so that the blow sucks the air in before it lands. Ends exactly at the hit."""
    wet = k.room(np.pad(source[:, :int(.3 * k.RATE)], ((0, 0), (0, int(seconds * k.RATE)))), seconds + .3, seed, loss, aspect)
    wet = k.tilt(k.unit(wet[:, :int(seconds * k.RATE)])[:, ::-1], low=low)
    n = wet.shape[1]
    return wet * k.curve(n, (0, 0), (seconds * .6, .3), (seconds - .012, 1), (seconds - .002, 0))


def drop(top, bottom, fall=.4, seconds=1.9, drive=2.):
    """Low fall under the hit. Its overtones carry it on small speakers."""
    body = k.csound(2, seconds, top, bottom, fall, drive, .003)
    return body * k.curve(body.shape[1], (0, 1), (.5, .8), (seconds, 0))


def ring(note, *parts, seed=0, seconds=2.2, die=.5):
    """A struck body in which no single partial stands out: each entry is (share of the note, gain, ring), mixed to one."""
    out = k.silence(seconds)
    for i, (ratio, gain, tail) in enumerate(parts):
        body = k.csound(1, seconds, note * ratio, tail, note * ratio * 6, .001, seed + i, 1.004 + .006 * i)
        # The lowest partial of a plate carries nearly all of its energy. Take it back.
        k.put(out, k.tilt(body, dips=((note * ratio, .1, -13),)), 0, gain, pan=(-1) ** i * .35)
    return k.unit(out) * k.curve(out.shape[1], (0, 1), (seconds * die, .55), (seconds - .05, .02), (seconds, 0))


def widen(x, amount):
    middle, side = x.mean(axis=0), (x[0] - x[1]) / 2
    return np.stack([middle + side * amount, middle - side * amount])


def smear(x, seed, seconds, density=24, start=1., end=.5, size=.12, rate=.25):
    """Grains of the blow, spread over time and falling in pitch."""
    return k.csound(6, seconds, density, start, end, size, rate, seed, source=x)


def finish(x, seed, wet=.45, seconds=2.4, loss=.0022, aspect=.55, gate=None, stop=None):
    """Dark, long room. `gate` cuts it like a noise gate; `stop` seconds ends everything dead, with a short breath back."""
    dark = k.tilt(k.room(k.tilt(x, low=110, high=4200), seconds, seed, loss, aspect, gate=gate), high=4800)
    x = x + wet * widen(k.unit(dark), 1.5) * np.max(abs(x))
    if stop:
        x = x * k.curve(x.shape[1], (0, 1), (stop, 1), (stop + .012, .05), (stop + .1, .22), (LENGTH, 0))
    return x


def echo(x, gap, feedback=.55, times=6, high=3200, spread=.8):
    """Echoes that jump from side to side and lose their top each time."""
    out = x.copy()
    turn = x.mean(axis=0, keepdims=True).repeat(2, 0)
    for i in range(1, times + 1):
        turn = k.tilt(turn, low=140, high=high * .82 ** i)
        k.put(out, turn, gap * i, feedback ** i, pan=spread * (-1) ** i)
    return out


def phase(x, start, end, depth=.9, stages=(1., 1.7, 2.9, 4.6)):
    """Notches that sweep from `start` to `end` Hz, the right side a little behind the left."""
    size, hop = 1024, 256
    window = np.hanning(size)
    f = np.fft.rfftfreq(size, 1 / k.RATE)
    padded = np.pad(x, ((0, 0), (size, size)))
    out = np.zeros_like(padded)
    count = (padded.shape[1] - size) // hop
    for i in range(count):
        at = i * hop
        for side in (0, 1):
            u = np.clip(i / count - .04 * side, 0, 1)
            centre = start * (end / start) ** u
            cut = np.ones(len(f))
            for s in stages:
                cut *= 1 - depth * np.exp(-.5 * (np.log2(np.maximum(f, 1) / (centre * s)) / .17) ** 2)
            out[side, at:at + size] += np.fft.irfft(np.fft.rfft(padded[side, at:at + size] * window) * cut) * window
    return out[:, size:-size] / 1.5
