"""Sector IV: ink and torn strips on white. Fibre, wet ink, something that grows."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, ring, smear, swell, widen


def coral(seed, take):
    """Fibres stretch and tear one by one, a wet weight lands, and the growth goes on in the dark behind it."""
    x = k.silence(LENGTH)
    stretch = k.csound(4, HIT, 260, 1150, 9, 84, 9, seed, .02)
    k.put(x, k.tilt(stretch, low=150, high=3200), 0, .9, pan=((0, -.95), (HIT, .6)), env=((0, .3), (.42, 1), (HIT, 0)))
    wet = k.chuck(.9, seed, 5.5, (.8, .66, .95)[take], 1.3, 'flesh', 1500, .3)
    pulp = k.csound(1, 1.2, 61, .22, 340, .016, seed, 1.5)
    blow = k.silence(1.6)
    k.put(blow, wet, 0, 1.2)
    k.put(blow, pulp, 0, .8)
    k.put(x, swell(blow, seed, loss=.006, low=80), 0, .8)
    k.put(x, k.shape(k.tilt(k.drive(blow, 3), low=62, high=3400), 1.4), HIT, 1.5)
    k.put(x, drop(74, 35, .7, 1.6, 2.2), HIT, .32)
    # Growth: dull cracks that come faster again, closing in from both sides.
    rng = np.random.default_rng(seed)
    at, gap = .16, .2
    while at < 1.85:
        crack = k.collider(.16, seed + int(at * 1000), R0=700, R1=30, TUNE=rng.uniform(.24, .5), HOLD=5200, DECAY=.7, COMB=.019)
        k.put(x, k.tilt(crack, low=180, high=3000), HIT + at, .62 * rng.uniform(.6, 1), pan=rng.choice((-1, 1)) * (1 - at / 2.1))
        at, gap = at + gap * rng.uniform(.8, 1.2), max(.045, gap * (.84, .78, .88)[take])
    # A throat without a head: air in a narrow tube that slides open and shut.
    throat = k.csound(3, 1.9, 118, 63, .42, 340, 1250, seed + 3, .5)
    throat = phase(k.tilt(throat, low=90, high=2600), 260, 900, .95, (1., 2.3, 3.9))
    k.put(x, k.tape(throat, seed, sag=(5, 95), wow=(4.7, 3.2), flutter=60, drive=3.4, head=2100)[:, :int(1.9 * k.RATE)], HIT + .18,
          (.9, 1.1, .7)[take], env=((0, 0), (.45, 1), (1.3, .7), (1.9, 0)))
    crawl = smear(blow, seed, 1.8, 11, .55, 1.25, .1, .3)
    k.put(x, widen(k.tilt(crawl, low=120, high=2400), 1.8), HIT + .3, .5, env=((0, 0), (1.4, 1), (1.62, 0)))
    return finish(k.shape(x, 1.15), seed, (.4, .55, .3)[take], 1.7, .006, .4, stop=2.25)


def compass(seed, take):
    """A steel point is set down and turned: one round, two, faster, until it spins, and stops at you."""
    x = k.silence(LENGTH)
    prick = k.csound(1, .3, 520, .12, 6200, .0004, seed, 1)
    k.put(x, prick, 0, .6, pan=.8)
    # The first turn is the wind-up, the hit is the point biting into the board.
    bite = k.silence(1.4)
    k.put(bite, k.csound(1, 1.1, (156, 139, 175)[take], .3, 4400, .0008, seed + 1, 1.35), 0, 1)
    k.put(bite, k.chuck(.7, seed, .8, 1.25, .8, 'ice', 700, .5), 0, .9)
    k.put(x, swell(bite, seed, low=300), 0, .45)
    k.put(x, k.shape(k.drive(bite, 3), 1.9), HIT, 1.15)
    k.put(x, drop(140, 44, .22, .9, 2.6), HIT, .42)
    # Rounds: the scratch passes from side to side, its note rises as the arm speeds up.
    t = np.arange(int(1.75 * k.RATE)) / k.RATE
    turns = np.cumsum(np.interp(t, (0, 1.45, 1.75), (1.3, (9, 11, 7.5)[take], 9))) / k.RATE
    scratch = k.csound(4, 1.75, 700, 3000, 240, 1500, 9, seed + 3, .45)
    steel = k.csound(3, 1.75, 240, 880, .12, 700, 3600, seed + 4, .02)
    arm = k.tilt(k.unit(scratch) + .7 * k.unit(steel), low=350, high=7600)
    swing = np.sin(2 * np.pi * turns)
    near = .45 + .55 * np.cos(2 * np.pi * turns)
    arm = arm[:, :len(t)] * np.stack([1 - .85 * np.maximum(swing, 0), 1 + .85 * np.minimum(swing, 0)]) * near
    k.put(x, arm, HIT + .16, 1.05, env=((0, 0), (.1, .7), (1.45, 1), (1.5, 0)))
    # Dead stop, on the mark.
    stop = k.csound(1, .5, 415, .16, 5200, .0005, seed + 7, 1)
    k.put(x, k.drive(stop, 2), HIT + 1.66, .95)
    k.put(x, k.chuck(.35, seed + 1, .5, 1.7, .5, 'ice', 900, .5), HIT + 1.66, .7)
    return finish(x, seed, (.2, .28, .15)[take], 1.1, .003, .9)


def gold(seed, take):
    """Ice under load: it sings, it creaks, it goes. A vein of soft metal in it rings when the halves part."""
    x = k.silence(LENGTH)
    # Long cracks on a frozen lake: a chirp that falls, sent through a plate.
    for i, at in enumerate((0, .16, .29)):
        zap = k.csound(2, .26, 2600 - 500 * i, 170, .07, 1.2, .001)
        k.put(x, k.tilt(zap, low=200, high=6500), at, .42 + .1 * i, pan=(-.9, .85, -.3)[i], env=((0, 1), (.2, .2), (.25, 0)))
    split = k.silence(2.2)
    k.put(split, k.chuck(1.6, seed, 1.2, .6, 2.1, 'ice', 900, .9), 0, 1.2)
    k.put(split, k.csound(1, 1.8, (41, 37, 46)[take], .9, 700, .009, seed, 1.25), 0, 1)
    k.put(x, swell(split, seed), 0, .5)
    k.put(x, k.shape(k.tilt(k.drive(split, 3.2), low=62), 1.7), HIT, 1.35)
    k.put(x, drop(76, 26, .9, 2., 3.), HIT, .5)
    # The second, bigger break after a breath of nothing.
    second = HIT + (.52, .46, .6)[take]
    k.put(x, k.shape(k.drive(k.tilt(split, low=50, high=3200), 4), 1.5)[:, :int(1.7 * k.RATE)], second, .95, pan=.25)
    rubble = k.collider(1.5, seed, R0=420, R1=9, TUNE=.3, HOLD=5000, DECAY=1.5, COMB=.021)
    k.put(x, k.tilt(rubble, low=110, high=3600), second + .05, .7)
    vein = ring((233, 208, 262)[take], (1, 1, .9), (1.19, .8, .8), (2.02, .7, .6), (3.01, .4, .4), seed=seed + 2, seconds=1.9, die=.6)
    k.put(x, k.tape(vein, seed, sag=(3, 24), wow=(3.1, 1.2), drive=1.6, head=5200)[:, :int(1.8 * k.RATE)], second + .06, .8,
          env=((0, 0), (.05, 1), (1.3, .5), (1.8, 0)))
    return finish(x, seed, (.55, .7, .4)[take], 2.8, .0007, .5)


CUES = {'entrance_coral': coral, 'entrance_compass': compass, 'entrance_gold': gold}
