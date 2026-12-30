"""The seven cues of a critical hit on the player. Each lasts as long as its disturbance in src/engine/pictureBreak.ts.

Hard in the first 0.12 s, a quarter of that after 0.24 s, like the picture. From there on a dip leaves the band of
the enemy warnings free.
"""
import numpy as np

import kit as k

LENGTH = {'melee': .5, 'shockwave': .8, 'laser': .6, 'projectile': .5, 'explosion': 1., 'hazard': .8, 'ailment': 1.}
# Where the wind-up tones of the enemies sit (scripts/sound/rank.py and fight.mjs).
WARNING = ((1150, .55, -9), (2300, .6, -9))


def clear(x):
    """The warning band closes after the blow has landed."""
    n = x.shape[1]
    late = k.curve(n, (0, 0), (.1, 0), (.22, 1))
    return x * (1 - late) + k.tilt(x, dips=WARNING) * late


def end(x, seconds, fall):
    """Follows the picture: full, then `fall` of it, then out exactly at the end."""
    return x * k.curve(x.shape[1], (0, 1), (.13, 1), (.26, fall), (seconds * .8, fall * .8), (seconds, 0))


def gate(x, *spans):
    """Silence between (seconds from, to), with 1.5 ms edges."""
    level = np.ones(x.shape[1])
    for start, stop in spans:
        level = np.minimum(level, k.curve(x.shape[1], (start, 1), (start + .0015, .04), (stop - .0015, .04), (stop, 1)))
    return x * level


def melee(seed, j):
    # A slab jolts sideways in three slips, hangs, and snaps back into its frame.
    x = k.silence(.5)
    slab = k.csound(1, .5, 88 * j(), .5, 2300, .004, seed, 1.5)
    k.put(x, k.shape(slab, 1.8), 0, 1)
    k.put(x, k.chuck(.3, seed, 1.6, 1.02 * j(), .7, 'hull', 1500, .6), 0, .9)
    x = gate(x, (.038, .056), (.083, .104), (.127, .142))
    for i, at in enumerate((.057, .105, .143)):
        slip = k.csound(1, .07, (173 - 22 * i) * j(), .35, 4200, .0012, seed + i + 1, 1.22)
        k.put(x, k.tilt(k.drive(slip, 3), low=150), at, .95 - .15 * i, pan=(-1) ** i * .9, env=((0, 1), (.02, .9), (.026, 0)))
    k.put(x, k.csound(2, .26, 128 * j(), 43, .1, 2.6, .002), 0, .5)
    pull = k.csound(1, .16, 256 * j(), 1.3, 3300, .002, seed + 7, .7)[:, ::-1]
    k.put(x, pull, .2, .5, pan=((0, .8), (.16, 0)), env=((0, 0), (.15, 1), (.158, 0)))
    k.put(x, k.shape(k.chuck(.14, seed + 9, .35, 1.9 * j(), .5, 'hull', 1800, .6), 1.6), .362, 1.1)
    x = k.shape(x, 1.5, .9)
    return x + .3 * k.room(x, .6, seed, .003, .8, gate=.12)


def shockwave(seed, j):
    # One ring of pressure: it presses the ears shut, passes from the middle to both sides and leaves the air bent.
    x = k.silence(.8)
    k.put(x, k.csound(2, .6, 96 * j(), 31, .3, 1.8, .005), 0, .62)
    ring = k.shape(k.csound(3, .62, 420 * j(), 61, .3, 240, 5200, seed, .012), 1.4)
    wide = k.curve(ring.shape[1], (0, .1), (.25, 1.4), (.6, 1.9))
    middle, side = ring.mean(axis=0), (ring[0] - ring[1]) / 2
    k.put(x, k.tilt(k.unit(np.stack([middle + side * wide, middle - side * wide])), low=90), .008, 1.25)
    echo = k.csound(3, .42, 190 * j(), 92, .4, 4200, 380, seed + 3, .16)
    k.put(x, k.tilt(echo, low=120), .27, .85, pan=((0, -.9), (.4, .9)))
    k.put(x, k.chuck(.3, seed, 3.5, .62 * j(), .8, 'hull'), 0, .5)
    return x + .4 * k.room(k.tilt(x, low=130), .9, seed, .003, .5, gate=.4)


def laser(seed, j):
    # A line burns across, and the picture tears away from it to the other side.
    x = k.silence(.6)
    k.put(x, k.csound(2, .16, 230 * j(), 62, .05, 3, .001), 0, .42)
    k.put(x, k.chuck(.2, seed, .25, 2.2 * j(), .5, 'glass', 2500, .7), 0, .7)
    burn = k.csound(8, .42, 97 * j(), .12, 1240, 3.5, 3200, seed)
    k.put(x, k.tilt(k.drive(burn, 5), low=260), 0, 1.1, pan=((0, -.95), (.2, .95)))
    rip = k.tilt(k.csound(4, .55, 11500 * j(), 2100, 1300, 34, 12, seed, .03), low=500)
    k.put(x, rip, .006, 1.5, pan=((0, -.95), (.13, .95), (.5, -.3)))
    k.put(x, k.csound(4, .5, 2600, 520, 210, 17, 14.5, seed + 2, .06), .03, .8, pan=((0, .7), (.4, -.7)))
    k.put(x, k.collider(.42, seed, source=rip, WIPE=.55, WIDTH=.4, STICK=9), .15, .8)
    return x + .2 * k.room(k.tilt(x, low=300), .5, seed, .0006, .9, gate=.2)


def projectile(seed, j):
    # Punched through: crack, a breath of nothing where the hole is, then the fragments scatter and it closes.
    x = k.silence(.5)
    k.put(x, k.csound(2, .06, 260 * j(), 70, .02, 3, .0008), 0, .9)
    k.put(x, k.chuck(.12, seed, .25, 1.7 * j(), .35, 'hull', 4200, .8), 0, 1)
    k.put(x, k.csound(4, .05, 9000, 1400, 2000, 600, 6, seed, .5), 0, 1.1)
    x = gate(x, (.044, .083))
    chips = k.tilt(k.collider(.4, seed, R0=420, R1=60, TUNE=.9 * j(), HOLD=5200, DECAY=1, COMB=.0091), low=420)
    k.put(x, k.shape(chips, 1.6), .083, 1.9)
    k.put(x, k.csound(1, .2, 157 * j(), .3, 2600, .001, seed + 4, 1.3), .083, .32, pan=((0, -.5), (.2, .5)))
    k.put(x, k.unit(chips[:, :7200])[:, ::-1], .3, 1.1, env=((0, 0), (.13, 1), (.15, 0)))
    x = k.shape(x, 1.6, 1)
    return x + .2 * k.room(k.tilt(x, low=250), .5, seed, .0008, .7, gate=.13)


def explosion(seed, j):
    # The deep one. The blast is cut into blocks that fly off to the sides and settle one after the other.
    x = k.silence(1.)
    k.put(x, k.csound(2, .95, 104 * j(), 29, .3, 2.2, .003), 0, .62)
    blast = k.silence(.6)
    k.put(blast, k.csound(4, .6, 6500, 210, 900, 60, 4, seed, .55), 0, 1.3)
    k.put(blast, k.csound(1, .6, 61 * j(), .7, 1900, .007, seed, 1.8), 0, .9)
    k.put(blast, k.chuck(.4, seed, 2.4, .74 * j(), .9, 'hull', 1900, .7), 0, 1)
    blast = k.drive(blast, 1.8)
    k.put(x, blast, 0, 1.1, env=((0, 1), (.12, 1), (.15, .16), (.5, 0)))
    rng = np.random.default_rng(seed)
    at, turn = .15, 1
    while at < .52:
        size, start = rng.uniform(.03, .062), rng.uniform(0, .16)
        block = blast[:, int(start * k.RATE):][:, :int(size * k.RATE)]
        step = rng.choice([.5, .67, 1., 1.5])
        reach = int(block.shape[1] / step)
        block = np.stack([np.interp(np.arange(reach) * step, np.arange(block.shape[1]), side) for side in block])
        size = reach / k.RATE
        block = k.tilt(np.round(k.unit(block) * 14) / 14, low=110)
        k.put(x, block, at, 1.15 * (1 - .8 * at), pan=turn * rng.uniform(.4, 1), env=((0, 0), (.002, 1), (size * .85, 1), (size, 0)))
        at, turn = at + size + rng.uniform(.018, .045), -turn
    for i, t in enumerate((.6, .74, .85)):
        k.put(x, k.chuck(.2, seed + i, 2.5, (.9 + .14 * i) * j(), .6, 'hull', 600, .4), t, .8 - .18 * i, pan=(.6, -.7, .1)[i])
    x = k.shape(x, 1.3)
    return x + .42 * k.room(k.tilt(x, low=80), 1.2, seed, .002, .45, gate=.45)


def hazard(seed, j):
    # The signal is gone: a carrier wanders beside its station, whole rows drop out, hiss fills the holes.
    x = k.silence(.8)
    k.put(x, k.csound(5, .8, 415 * j(), 236, .09, 3, .8, seed, 71), 0, 1.1, pan=((0, -.6), (.4, .7), (.8, -.4)))
    k.put(x, k.csound(5, .78, 104 * j(), 78, .03, 3, .6, seed + 1, 50), .01, .55)
    k.put(x, k.chuck(.2, seed, 2, .9 * j(), .6, 'hull', 900, .5), 0, .7)
    x = k.tape(x, seed, sag=(6, 46), wow=(5.7, 1.6), flutter=30, drive=1.5, head=6400)
    rng = np.random.default_rng(seed)
    rows, at = [], .1
    while at < .7:
        rows.append((at, at + rng.uniform(.022, .06)))
        at = rows[-1][1] + rng.uniform(.045, .11)
    signal = gate(x, *rows)
    hiss = k.csound(4, .8, 7800, 4300, 60, 21, 5, seed, .35)
    holes = 1 - gate(np.ones_like(x), *rows)
    x = signal + k.unit(hiss) * (.10 + .55 * holes)
    comb = np.roll(signal, int(.0117 * k.RATE), axis=1) * .4
    comb[:, :int(.0117 * k.RATE)] = 0
    return x + comb[::-1]


def ailment(seed, j):
    # The picture runs down: a wet tape that slows until it stands.
    x = k.silence(1.)
    k.put(x, k.chuck(.4, seed, 3.5, 1.1 * j(), 1.2, 'flesh', 900, .5), 0, 1)
    k.put(x, k.csound(5, 1., 262 * j(), 262, .004, 2, .55, seed, 33), 0, 1.2, pan=((0, -.4), (1, .4)))
    k.put(x, k.csound(5, 1., 131 * j(), 131, .004, 2, .5, seed + 1, 27), 0, .8)
    k.put(x, k.csound(2, .3, 110 * j(), 45, .1, 2.2, .004), 0, .5)
    wet = k.collider(.95, seed, R0=150, R1=60, TUNE=.55 * j(), HOLD=14000, DECAY=1.5, COMB=.019)
    k.put(x, k.tilt(wet, low=180, high=4200), .03, .45)
    x = k.tape(x, seed, sag=(3, 400), wow=(2.3, .8), flutter=14, drive=1.5, head=5600)
    # Two slow resonances swallow the rest, like water closing over it.
    grains = k.csound(6, .8, 28, .8, .35, .12, .3, seed, source=x)
    k.put(x, k.tilt(grains, low=100, high=2200), .2, .3, pan=((0, -.8), (.8, .8)))
    return x + .3 * k.room(k.tilt(x, low=110), 1., seed, .004, .5, gate=.6)


FALL = {'melee': .75, 'shockwave': .5, 'laser': .5, 'projectile': .8, 'explosion': .65, 'hazard': .5, 'ailment': .6}


def score(kind, take):
    seed = 9100 + 97 * list(LENGTH).index(kind) + 13 * take
    rng = np.random.default_rng(seed)
    x = globals()[kind](seed, lambda: rng.uniform(.93, 1.07))
    return end(clear(k.unit(x)), LENGTH[kind], FALL[kind])


CUES = {f'break_{kind}': ('hit', 4, lambda take, kind=kind: score(kind, take)) for kind in LENGTH}
