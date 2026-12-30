"""Sector I: ochre plates bolted over an open frame. Sheet metal, dust, bolts."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, smear, swell, widen


def auditor(seed, take):
    """Gets up off one knee: plates grind over each other, lock, and a counter runs down inside the chest."""
    x = k.silence(LENGTH)
    low = (57, 49, 64)[take]
    slab = k.csound(1, 1.9, low, (.7, 1.1, .5)[take], 1500, .006, seed, 1.35)
    shell = k.chuck(.5, seed, 2.2, .72, .9, 'hull', 900, .5)
    blow = k.silence(1.9)
    k.put(blow, slab, 0, 1)
    k.put(blow, shell, 0, 1.1)
    # The grind on the way up: two plates, left and right, that slip more and more often.
    for side in (-1, 1):
        rasp = k.csound(4, HIT, 420 + 90 * side, 1500, 14, 120, 13, seed + side, .05)
        k.put(x, k.tilt(rasp, low=160, high=5200), 0, .8, pan=((0, side * .95), (HIT, side * .15)),
              env=((0, .25), (.08, .5), (HIT - .03, 1), (HIT, 0)))
    k.put(x, swell(blow, seed), 0, .8)
    k.put(x, drop(118, (33, 30, 36)[take], drive=3.2), HIT, (.42, .5, .36)[take])
    hit = k.drive(blow, (2.4, 3.6, 1.8)[take])
    k.put(x, k.shape(k.tilt(hit, low=75), 1.7), HIT, 1.5)
    # Loose plates settle after the lock, each at its own place.
    for i, at in enumerate((.085, .19, .27, .43)):
        plate = k.csound(1, .5, low * (2.9 + i * .61), .5, 3100, .0015, seed + 11 + i, 1.06)
        k.put(x, k.tilt(plate, low=140), HIT + at, (.85 - .12 * i), pan=(-.8, .75, -.4, .95)[i])
    # Smear of the blow, sinking: the size of the thing.
    k.put(x, k.tilt(smear(blow, seed, 1.7, 19, .74, .37, .19, .16), low=70, high=1700), HIT + .12,
          (.7, .9, .6)[take], env=((0, 0), (.25, 1), (1.7, 0)))
    # The counter: small cogs that run fast, slow down and stop on the last figure.
    at, step, turn = HIT + .5, .047, -1
    while at < 2.05:
        cog = k.chuck(.07, seed + int(at * 100), .3, 2.6, .35, 'hull', 1500, .5)
        k.put(x, k.tilt(cog, low=600), at, (.6, .45, .8)[take] * (1 if step < .16 else 1.25), pan=turn * .55)
        at, step, turn = at + step, step * 1.17, -turn
    # Breath of the chest: low air that comes twice and is torn once.
    air = k.csound(3, 1.8, 74, 51, .5, 300, 900, seed + 5, .35)
    k.put(x, k.tape(k.tilt(air, low=60, high=2200), seed, sag=(5, 70), wow=(2.1, 1.4), flutter=20, drive=2.2, head=2600)[:, :int(1.8 * k.RATE)],
          HIT + .3, .7, pan=((0, .5), (1.6, -.5)))
    carrier = k.csound(5, .22, 640, 210, .3, 40, .6, seed, 83)
    k.put(x, widen(k.tilt(carrier, low=250, high=5200), 1.6), HIT + 1.18, .5, env=((0, 1), (.16, .8), (.21, 0)))
    return finish(k.shape(x, 1.25), seed, (.6, .85, .5)[take], 2.8, .0012, .55, stop=(None, None, 2.35)[take])


def deck(seed, take):
    """A deck hatch rolls shut over your head, then the printer in it writes three lines about you, and tears them off."""
    x = k.silence(LENGTH)
    # Rollers under the hatch: evenly spaced knocks that come closer, from the right to the left.
    at, step, i = 0., .085, 0
    while at < HIT - .02:
        k.put(x, k.chuck(.09, seed + i, 1.4, 1.35, .5, 'hull', 700, .4), at, .3 + 1.1 * at, pan=.9 - 3.2 * at)
        at, step, i = at + step, step * .84, i + 1
    hatch = k.csound(1, 1.5, (78, 71, 86)[take], .5, 2100, .004, seed, 1.02)
    boom = k.chuck(1.1, seed, 3.2, .58, 1.4, 'hull', 500, .4)
    blow = k.silence(1.6)
    k.put(blow, hatch, 0, 1)
    k.put(blow, boom, 0, 1.2)
    k.put(x, swell(blow, seed), 0, .5)
    k.put(x, k.shape(k.tilt(k.drive(blow, 2.6), low=66, high=6200), 1.9), HIT, 1.4)
    k.put(x, drop(102, 37, .3, 1., 2.6), HIT, .36)
    # The printer: a needle head that runs left to right, three lines, each shorter and lower.
    rng = np.random.default_rng(seed)
    start = HIT + .42
    for line, (length, tune) in enumerate(((.42, 2.9), (.34, 2.6), (.24, 2.3))):
        t = 0.
        while t < length:
            if rng.random() > .16:
                needle = k.csound(1, .05, 330 * tune * rng.uniform(.97, 1.03), .05, 5200, .0004, seed + int(t * 900), 1)
                k.put(x, k.tilt(needle, low=700, high=7600), start + t, (1.05, .95, .85)[line], pan=-.9 + 1.8 * t / length)
            t += (.026, .03, .023)[take]
        # The carriage slams back.
        back = k.csound(4, .1, 2400, 700, 160, 30, 6, seed + line, .4)
        k.put(x, k.tilt(back, low=300), start + length, .8, pan=((0, .9), (.1, -.9)))
        start += length + .12
    rip = k.csound(4, .22, 900, 5200, 60, 700, 4, seed + 9, .05)
    k.put(x, k.drive(k.tilt(rip, low=500), 2), start, 1.05, pan=((0, -.8), (.2, .8)), env=((0, .3), (.15, 1), (.21, 0)))
    hum = k.csound(8, 1.9, 50, .02, 300, 4, 1500, seed)
    k.put(x, k.tilt(hum, low=60, high=1800), HIT + .2, .3, env=((0, 0), (.2, 1), (1.6, .8), (1.7, 0)))
    return finish(x, seed, (.3, .4, .24)[take], 1.3, .004, .8)


def architect(seed, take):
    """Three strokes of a pencil the size of a girder, and what it draws falls into place: beam, beam, beam, building."""
    x = k.silence(LENGTH)
    for i, (at, long) in enumerate(((0, .13), (.15, .12), (.29, .15))):
        stroke = k.csound(4, long, 2100 + 500 * i, 3600 + 700 * i, 420, 900, 3.2, seed + i, .35)
        k.put(x, k.tilt(stroke, low=900, high=9000), at, .75, pan=((0, (-1) ** i * .9), (long, -(-1) ** i * .9)),
              env=((0, 0), (long * .7, 1), (long, 0)))
    beams = k.silence(2.4)
    gaps = ((0, .36, .72), (0, .3, .6), (0, .42, .84))[take]
    for i, (at, hz) in enumerate(zip(gaps, (92, 69, 52))):
        beam = k.csound(1, 1.4, hz, .85 + .3 * i, 1300, .003, seed + 10 + i, 1.0)
        # Each beam still slides a little after it lands.
        slide = k.csound(5, .22, hz * 6, hz * 4.2, .02, 9, .4, seed + i, hz * 1.5)
        k.put(beams, k.shape(k.drive(beam, 2.4), 1.8), at, 1. + .14 * i, pan=(-.75, .75, 0)[i])
        k.put(beams, k.tilt(slide, low=200, high=2600), at + .05, .3, pan=(-.75, .75, 0)[i], env=((0, 1), (.2, 0)))
    k.put(x, echo(k.tilt(beams, low=48, high=5200), .118, .34, 3, 3000), HIT, 1.35)
    k.put(x, drop(84, 29, .5, 1.5, 3.), HIT + gaps[2], .5)
    # Paper: the whole sheet flutters under the last beam.
    sheet = k.csound(4, 1.1, 1400, 380, 46, 9, 1.4, seed + 40, .3)
    k.put(x, widen(k.tilt(sheet, low=260, high=5200), 1.7), HIT + gaps[2] + .05, .5, env=((0, 0), (.05, 1), (1.1, 0)))
    ghost = phase(smear(beams, seed, 1.5, 21, 1.5, 1.46, .2, .3), 900, 2600)
    k.put(x, k.tilt(ghost, low=240, high=4200), HIT + gaps[2] + .1, .45, env=((0, 0), (.4, 1), (1.45, 0)))
    return finish(x, seed, (.5, .4, .62)[take], 2.2, .0016, .5)


CUES = {'entrance_auditor': auditor, 'entrance_deck': deck, 'entrance_architect': architect}
