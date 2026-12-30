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
