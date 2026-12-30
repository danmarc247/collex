"""Sector II: cobalt press. Hydraulics, cast iron, weight."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, ring, smear, swell, widen


def arbiter(seed, take):
    """The press fills, lets go, and knocks three times: the ruling."""
    x = k.silence(LENGTH)
    low = (43, 38, 47)[take]
    # Oil under pressure climbs a pipe until the valve gives.
    oil = k.csound(3, HIT, 38, 156, .22, 420, 3800, seed, .3)
    k.put(x, k.tilt(oil, low=60, high=4200), 0, .75, pan=((0, -.6), (HIT, .3)), env=((0, .2), (.4, 1), (HIT, 0)))
    iron = k.csound(1, 2., low, 1.3, 620, .011, seed, 1.12)
    anvil = k.chuck(.8, seed, 4.5, .46, .8, 'hull', 260, .3)
    blow = k.silence(2.)
    k.put(blow, iron, 0, 1)
    k.put(blow, anvil, 0, 1.3)
    k.put(x, swell(blow, seed), 0, .7)
    k.put(x, drop(88, (33, 31, 36)[take], .5, 1.6, 4.4), HIT, .3)
    for i, (at, gain) in enumerate(((0, 1.5), ((.62, .56, .7)[take], .95), ((1.24, 1.12, 1.4)[take], .7))):
        stroke = k.drive(blow, 3.2 - i * .5)[:, :int((2. - at) * k.RATE)]
        end = stroke.shape[1] / k.RATE
        stroke = stroke * k.curve(stroke.shape[1], (0, 1), *(((.42, .6), (.5, 0)) if i < 2 else ((.35, .5), (end, 0))))
        k.put(x, k.shape(k.tilt(stroke, low=72, high=(5200, 3600, 2600)[i]), 1.6), HIT + at, gain, pan=(0, -.35, .35)[i])
        # The valve lets off after each stroke.
        jet = k.csound(4, .3, 3100 - i * 500, 900, 1500, 500, 2, seed + i, .9)
        k.put(x, k.tilt(jet, low=500, high=6000), HIT + at + .13, .34, pan=(.8, -.8, .5)[i], env=((0, 0), (.03, 1), (.3, 0)))
    drone = phase(k.tilt(smear(blow, seed, 2.1, 13, .5, .37, .3, .1), low=50, high=1500), 300, 1100)
    k.put(x, k.tape(drone, seed, sag=(6, 110), wow=(1.4, 1.8), drive=2.6, head=1900)[:, :int(2.1 * k.RATE)], HIT + .1, .55,
          env=((0, 0), (.3, 1), (2.1, 0)))
    return finish(k.shape(x, 1.2), seed, (.5, .7, .4)[take], 2.2, .0018, .7, gate=(None, .5, None)[take])


def copper(seed, take):
    """A hinge that nobody has oiled for forty years, all the way open. Then the rust comes down like hail."""
    x = k.silence(LENGTH)
    # The hinge sticks and slips: a carrier with few dropouts, bent by hand, doubled a little apart.
    length = 1.25
    n = int(length * k.RATE)
    grind = k.csound(5, length, (310, 270, 355)[take], (540, 610, 470)[take], .09, 24, .55, seed, 57)
    other = k.csound(5, length, (196, 173, 224)[take], (430, 480, 370)[take], .11, 17, .4, seed + 3, 41)
    shriek = widen(k.drive(k.unit(grind) + .8 * k.unit(other)[:, :n], 2.2), 1.5)
    shriek = phase(k.tilt(shriek, low=180, high=5600), 700, 3400, .8)
    k.put(x, shriek, 0, .8, pan=((0, -.8), (1.2, .7)), env=((0, .1), (HIT - .05, .6), (HIT, 1), (1., .7), (length, 0)))
    gate = k.chuck(1.2, seed, 6, .5, 1.2, 'hull', 420, .6)
    blow = k.csound(1, 1.6, (49, 44, 55)[take], .6, 480, .012, seed, 1.2)
    k.put(x, k.shape(k.tilt(k.drive(blow, 3.4), low=70, high=3000), 1.5), HIT, 1.15)
    k.put(x, gate, HIT, 1.1)
    k.put(x, drop(70, 34, .6, 1.4, 4.), HIT, .34)
    # Hail of rust on sheet metal: dense, then single flakes.
    hail = k.collider(1.9, seed, R0=520, R1=5, TUNE=.42, HOLD=6200, DECAY=2.6, COMB=.0043)
    k.put(x, k.tilt(hail, low=240, high=6200), HIT + .32, .95, env=((0, 0), (.08, 1), (1.9, .5)))
    for i, at in enumerate((1.02, 1.3, 1.66)):
        flake = k.csound(1, .5, 210 + 67 * i, .34, 3600, .001, seed + i, 1.1)
        k.put(x, flake, HIT + at, .55 - .1 * i, pan=(.8, -.9, .3)[i])
    return finish(k.shape(x, 1.1), seed, (.4, .55, .3)[take], 1.9, .0024, .66)


def amber(seed, take):
    """Something thick is poured from high up, slower and lower with each gulp, and sets with one clear crack."""
    x = k.silence(LENGTH)
    at, gap, hz = 0., (.15, .17, .13)[take], 1.5
    i = 0
    while at < 1.62:
        gulp = k.chuck(.5, seed + i, 9 + 2 * i, hz, 1.5, 'flesh', 0)
        # A bubble closes: its note jumps up at the end.
        pop = k.csound(2, .16, 150 * hz, 420 * hz, .12, 1.4, .02)
        k.put(x, k.tilt(gulp, low=60, high=1900), at, .5 + .5 * min(1, at / HIT), pan=(-1) ** i * .55)
        k.put(x, k.tilt(pop, low=120, high=1500), at + .06, .42, pan=-(-1) ** i * .4, env=((0, 0), (.05, 1), (.15, 0)))
        at, gap, hz, i = at + gap, gap * 1.19, hz * .9, i + 1
    weight = k.csound(1, 1.8, (47, 42, 52)[take], .35, 260, .02, seed, 1.6)
    k.put(x, k.shape(k.tilt(k.drive(weight, 3), low=55, high=1300), 1.3), HIT, 1.3)
    k.put(x, drop(92, 27, 1.2, 2., 2.4), HIT, .55)
    # The stream itself, swallowed by its own weight.
    stream = k.csound(3, 1.9, 96, 41, .6, 900, 170, seed + 4, .3)
    k.put(x, phase(k.tilt(stream, low=60, high=1500), 1100, 240, .9), .1, .95, env=((0, 0), (.3, 1), (1.5, .8), (1.75, 0)))
    # Set: one crack, clean and high, then nothing moves.
    seal = ring((622, 554, 698)[take], (1, 1, .3), (1.71, .7, .2), (2.9, .5, .12), seed=seed, seconds=.9, die=.3)
    chip = k.collider(.35, seed, R0=900, R1=20, TUNE=2.1, HOLD=20000, DECAY=.6, COMB=.0011)
    k.put(x, seal, 1.86, .5)
    k.put(x, k.tilt(chip, low=1500), 1.86, .8)
    return finish(x, seed, (.34, .45, .25)[take], 1.8, .005, .7)


def cobalt(seed, take):
    """The foundry horn, blown by something that has lungs. It answers itself from the far end of the hall."""
    x = k.silence(LENGTH)
    breath = k.csound(4, HIT, 160, 700, 70, 260, 1.5, seed, .5)
    k.put(x, k.tilt(breath, low=90, high=2600), 0, .55, env=((0, 0), (.4, 1), (HIT, 0)))
    root = (55, 49, 62)[take]
    horn = k.silence(1.6)
    for i, (ratio, gain) in enumerate(((1, 1), (1.498, .75), (2.03, .55), (.5, .6))):
        reed = k.csound(5, 1.6, root * ratio * .94, root * ratio, .012, .5, .72, seed + i, 7 + 3 * i)
        k.put(horn, k.tilt(reed, low=45, high=2400), 0, gain, pan=(-.6, .6, 0, 0)[i])
    horn = k.drive(k.unit(horn), 2.8) * k.curve(int(1.6 * k.RATE), (0, 0), (.05, 1), (.7, .85), (1.05, 0))
    growl = k.csound(3, 1.2, root * 1.5, root, .7, 380, 700, seed + 7, .06)
    k.put(horn, k.tilt(growl, low=70, high=1800), 0, .6, env=((0, 1), (.8, .8), (1.1, 0)))
    k.put(x, horn, HIT, 1.3)
    press = k.chuck(1., seed, 8, .42, 1.3, 'hull', 260, .5)
    k.put(x, k.shape(press, 1.6), HIT, 1.2)
    k.put(x, drop(58, 28, .8, 1.8, 3.4), HIT, .5)
    # The answer: the same horn, dark, late and from behind.
    far = k.tilt(k.room(horn, 1.8, seed, .003, .5), low=60, high=900)[:, ::1]
    k.put(x, k.tape(widen(far, 1.6)[:, :int(1.5 * k.RATE)], seed, sag=(4, 160), wow=(1.1, 3), drive=2, head=1400)[:, :int(1.5 * k.RATE)],
          HIT + (.95, .85, 1.05)[take], .95, env=((0, 0), (.12, 1), (1.4, 0)))
    steam = k.csound(4, .7, 5200, 1500, 2600, 1200, 1, seed + 20, .9)
    k.put(x, k.tilt(steam, low=900, high=8000), HIT + 1.05, .3, pan=((0, -.9), (.7, .9)), env=((0, 0), (.05, 1), (.7, 0)))
    return finish(x, seed, (.45, .6, .35)[take], 2.6, .0015, .75)


CUES = {'entrance_arbiter': arbiter, 'entrance_copper': copper, 'entrance_amber': amber, 'entrance_cobalt': cobalt}
