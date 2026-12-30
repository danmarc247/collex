"""What discharges, sprays and leaks in the Zones. One channel, because the game places each at its spot.

The picture sets the lengths: a discharge is gone after 0.45 s, sparks fall for 0.85 s, a vent swells for seconds.
"""
import numpy as np

import kit as k
from breaks import WARNING


def mono(x):
    return x.mean(axis=0, keepdims=True)


def arc(take):
    # The current finds a way: a hard snap, two or three re-strikes on the mains, the plate behind it rings.
    seed = 7100 + take * 17
    rng = np.random.default_rng(seed)
    x = k.silence(.44)
    hz = 97 * rng.uniform(.94, 1.07)
    k.put(x, k.chuck(.1, seed, .25, rng.uniform(1.8, 2.5), .3, 'hull', 5200, .8), 0, .8)
    at = 0.
    for i in range(2 + take % 3):
        size = rng.uniform(.035, .09)
        burst = k.csound(8, size + .02, hz, rng.uniform(.15, .5), rng.uniform(900, 1700), 4, rng.uniform(2900, 4600), seed + i)
        k.put(x, k.drive(burst, 4), at, 1.1 * .72 ** i, env=((0, 1), (size, .55), (size + .015, 0)))
        at += size + rng.uniform(.012, .05)
    hum = k.csound(8, .4, hz / 2, .05, 240, 6, 700, seed + 9)
    k.put(x, k.tilt(hum, high=900), .01, .5, env=((0, 1), (.38, 0)))
    x = k.shape(x, 1.5)
    x = x + .3 * k.room(k.tilt(x, low=200), .4, seed, .0012, .7, gate=.2)
    return mono(x * k.curve(x.shape[1], (0, 1), (.3, .6), (.44, 0)))


def sparks(take):
    # One spit at the break, then grains that crackle ever more rarely and tick on the floor.
    seed = 7300 + take * 23
    rng = np.random.default_rng(seed)
    x = k.silence(.95)
    k.put(x, k.csound(4, .09, 11000, 3200, 1900, 420, 5, seed, .4), 0, 1.)
    spray = k.collider(.7, seed, R0=rng.uniform(380, 620), R1=14, TUNE=rng.uniform(1.5, 2.1), HOLD=14000, DECAY=.35, COMB=.0031)
    k.put(x, k.tilt(spray, low=1500), .004, 1.2)
    for _ in range(5):
        at = rng.uniform(.42, .84)
        k.put(x, k.chuck(.06, int(seed + at * 999), .2, rng.uniform(2.6, 3.8), .25, 'glass'), at, rng.uniform(.12, .34) * (1.3 - at))
    x = k.shape(k.tilt(x, low=700), 1.4)
    return mono((x + .14 * k.room(x, .4, seed, .0006, .8, gate=.16)) * k.curve(x.shape[1], (0, 1), (.8, .8), (.95, 0)))


def steam(take):
    # A valve that gives way: the pressure rises through a loose lip that flutters, then sinks back.
    seed = 7500 + take * 31
    rng = np.random.default_rng(seed)
    long = rng.uniform(1.5, 1.95)
    x = k.silence(long)
    lip = rng.uniform(14, 27)
    jet = k.csound(4, long, rng.uniform(5200, 6800), rng.uniform(2300, 3300), 900, 340, 3, seed, .85)
    body = k.csound(3, long, 520 * rng.uniform(.85, 1.2), 340, .06, 2600, 900, seed + 1, .3)
    t = np.arange(x.shape[1]) / k.RATE
    drift = np.interp(t, np.linspace(0, long, 9), rng.uniform(-3, 3, 9))
    flap = .5 + .5 * np.sin(2 * np.pi * np.cumsum(lip + drift) / k.RATE)
    swell = k.curve(x.shape[1], (0, 0), (.09, .45), (long * .3, 1), (long * .55, .6), (long, 0)) ** 1.4
    k.put(x, jet, 0, 1.)
    k.put(x, body, 0, .5)
    x *= swell * (1 - .5 * flap)
    # The wind-up tones of the enemies stay free.
    return mono(k.tilt(x + .3 * k.room(x, .7, seed, .003, .6), low=300, dips=WARNING))


SOFT = {'bitrate': '40k', 'low': 60}
CUES = {'fault_arc': ('machine', 6, arc, {**SOFT, 'bitrate': '56k'}), 'fault_sparks': ('machine', 6, sparks, SOFT),
        'fault_steam': ('machine', 6, steam, SOFT)}
