"""Sector V and the finale: wires under tension, and a blade that takes its time."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, ring, smear, swell, widen


def weaver(seed, take):
    """Wires are wound tight, four of them snap from four sides, and the loose ends whip on in the dark."""
    x = k.silence(LENGTH)
    for side, hz in ((-1, 210), (1, 283)):
        wind = k.csound(5, HIT, hz, hz * 3.1, .12, 34, .22, seed + side, 19)
        k.put(x, k.tilt(wind, low=170, high=3600), 0, .42, pan=side * .9, env=((0, .1), (.43, 1), (HIT, 0)))
    snaps = k.silence(2.3)
    notes = ((233, 311, 196, 277), (185, 262, 220, 311), (262, 349, 208, 294))[take]
    for i, (at, hz) in enumerate(zip((0, .045, .095, .15), notes)):
        wire = k.csound(1, .34, hz * .5, .11, 2700, .0007, seed + i, 1.9)
        wire = wire * k.curve(wire.shape[1], (0, 1), (.2, .3), (.34, 0))
        whip = k.csound(4, .12, 7200, 900, 1800, 300, 7, seed + 20 + i, .7)
        k.put(snaps, k.drive(wire, 2.8), at, 1.05 * .9 ** i, pan=(-.9, .9, -.5, .55)[i])
        k.put(snaps, k.tilt(whip, low=500), at, .75, pan=(-.9, .9, -.5, .55)[i])
    k.put(x, swell(snaps, seed, low=200), 0, .7)
    frame = k.chuck(.6, seed, 2.4, .9, .9, 'hull', 700, .6)
    k.put(x, k.shape(k.tilt(frame, low=70), 1.6), HIT, .9)
    k.put(x, drop(132, 46, .3, 1.3, 2.8), HIT, .36)
    k.put(x, echo(k.shape(snaps, 1.5), (.27, .235, .31)[take], (.68, .72, .62)[take], 7, 5200, .95), HIT, 1.1)
    # Loose ends: the snaps again, pulled out of tune on a tired tape.
    loose = k.tape(k.tilt(snaps, low=160, high=3800), seed, sag=(8, 210), wow=(5.5, 4), flutter=90, drive=2.4, head=2800)
    k.put(x, widen(phase(loose[:, :int(2.1 * k.RATE)], 2400, 380), 1.7), HIT + .24, .4, env=((0, 0), (.2, 1), (2.1, 0)))
    dust = k.collider(1.2, seed, R0=90, R1=11, TUNE=.8, HOLD=7000, DECAY=2.2, COMB=.0074)
    k.put(x, k.tilt(dust, low=600, high=5000), HIT + .35, .3)
    return finish(x, seed, .24, 2.2, .0014, .45)


def parallax(seed, take):
    """It passes you on the left. It passes you on the right. It has not moved, and it lands behind you."""
    x = k.silence(LENGTH)
    root = (130, 116, 146)[take]
    source = k.silence(1.3)
    k.put(source, k.csound(8, 1.3, root, .02, 740, 5, 2600, seed), 0, .8)
    k.put(source, k.csound(5, 1.3, root * 2.01, root * 1.99, .01, 2, .6, seed + 1, 31), 0, .7)
    source = k.unit(source)

    def fly(seconds, side, closest, speed):
        """A straight pass: pitch and level follow from where it is."""
        n = int(seconds * k.RATE)
        t = np.arange(n) / k.RATE - closest
        far = np.sqrt(1.5 ** 2 + (speed * t) ** 2)
        read = np.clip((t + closest) * k.RATE - (far - far[0]) / 343 * k.RATE * 5, 0, source.shape[1] - 2)
        voice = np.stack([np.interp(read, np.arange(source.shape[1]), c) for c in source])
        voice = voice * (1.5 / far) ** 1.2
        place = np.clip(speed * t / 9, -1, 1) * side
        return voice * np.stack([1 - np.maximum(place, 0) * .92, 1 + np.minimum(place, 0) * .92]) * k.curve(n, (0, 0), (.04, 1), (seconds - .05, 1), (seconds, 0))

    k.put(x, k.tilt(fly(HIT, 1, .3, 26), low=150, high=5000), 0, 1.0)
    blow = k.silence(1.2)
    k.put(blow, k.csound(1, 1., (64, 57, 72)[take], .4, 1500, .005, seed + 3, 1.6), 0, 1)
    k.put(blow, k.chuck(.7, seed, 2.6, .8, .8, 'hull', 700, .5), 0, 1)
    # The blow exists twice, a hair apart, one of them upside down: it has no place.
    twin = np.stack([blow[0], -np.roll(blow[1], int(.011 * k.RATE))])
    k.put(x, k.shape(k.drive(twin, 2.8), 1.7), HIT, 1.25)
    k.put(x, drop(110, 33, .5, 1.3, 2.8), HIT, .5)
    for i, (at, side, speed) in enumerate(((.3, -1, 22), (.8, 1, 17), (1.32, -1, 13))):
        k.put(x, phase(k.tilt(fly(.95, side, .36, speed), low=130, high=4400), 500 + 300 * i, 2200), HIT + at, (1., .85, .7)[i])
    back = swell(blow, seed + 1, .5, .003, .5)
    k.put(x, back, HIT + 1.42, .55)
    k.put(x, k.tilt(twin, low=60, high=1500)[:, :int(.42 * k.RATE)], HIT + 1.92, .8, env=((0, 1), (.3, .3), (.42, 0)))
    return finish(x, seed, (.3, .42, .22)[take], 1.9, .002, .5)


def cortex(seed, take):
    """Cells fire at random, find each other, and become one pulse. The pulse says something."""
    x = k.silence(LENGTH)
    rng = np.random.default_rng(seed)
    cell = [k.csound(8, .045, 210 + 60 * i, .05, 1300 + 480 * i, 9, 2600, seed + i) for i in range(5)]
    # From scattered to together: each round the cells stand closer to the beat.
    beats = (HIT, HIT + .42, HIT + .84, HIT + 1.2, HIT + 1.5, HIT + 1.74)
    for t in rng.uniform(0, HIT - .03, 34):
        k.put(x, cell[rng.integers(5)], float(t), .25 + .6 * float(t), pan=float(rng.uniform(-1, 1)))
    for round_, at in enumerate(beats):
        for i in range(11):
            off = abs(rng.normal(0, .075 * .55 ** round_))
            k.put(x, cell[i % 5], at + float(off), .5, pan=float(rng.uniform(-1, 1)))
    beat = k.silence(.5)
    k.put(beat, k.chuck(.45, seed, 5, 1.05, .6, 'flesh', 500, .3), 0, 1)
    k.put(beat, k.csound(2, .3, 128, 46, .06, 2.4, .002), 0, .8)
    beat = k.shape(k.drive(k.tilt(beat, low=52, high=3600), 2.6), 1.6)
    k.put(x, beat, HIT, 1.7)
    for i, at in enumerate(beats[1:]):
        k.put(x, beat[:, :int(.4 * k.RATE)], at, (.7, .78, .86, .92, 1.)[i], env=((0, 1), (.2, .4), (.39, 0)))
    k.put(x, drop(96, 30, .5, 1.2, 3.), HIT, .5)
    # The voice: three formants that move through a buzz, no word in it.
    buzz = k.csound(5, 1.75, (92, 82, 104)[take], (74, 66, 83)[take], .03, 3, .8, seed + 9, 13)
    said = sum(k.tilt(buzz, low=lo, high=hi) * g for lo, hi, g in ((260, 560, 1), (900, 1500, .8), (2300, 2900, .5)))
    said = phase(k.unit(said), 450, 1500, .95, (1., 2.2, 4.1))
    said = said * k.curve(said.shape[1], (0, 0), (.12, 1), (.3, .25), (.42, 1), (.72, .2), (.84, 1), (1.15, .3), (1.25, 1), (1.6, .7), (1.74, 0))
    k.put(x, k.drive(said, 2), HIT + .1, .85)
    storm = k.collider(1.5, seed, R0=30, R1=900, TUNE=.9, HOLD=9000, DECAY=.5, COMB=.0031)
    storm = storm[:, ::-1] * k.curve(storm.shape[1], (0, 0), (1.4, 1), (1.47, 0))
    k.put(x, k.tilt(storm, low=700, high=6500), HIT + .3, .5)
    return finish(x, seed, (.28, .38, .2)[take], 1.5, .003, .6, stop=2.62)


def pale(seed, take):
    """A blade is drawn, very slowly for so little time. Then one clean note, and a cold hall that will not stop agreeing."""
    x = k.silence(LENGTH)
    edge = ring((392, 349, 440)[take], (1, 1, .5), (2.41, .9, .3), (3.9, .6, .2), (6.27, .4, .12), seed=seed, seconds=2.4, die=.3)
    draw = k.collider(HIT + .3, seed, source=edge[:, :int((HIT + .3) * k.RATE)], WIPE=.1, WIDTH=.12, STICK=9)
    draw = k.tilt(draw[:, :int(HIT * k.RATE)][:, ::-1], low=900)
    k.put(x, k.drive(draw, 2.5), 0, 1.15, pan=((0, -1), (HIT, .9)), env=((0, .06), (.3, .5), (.42, 1), (HIT, 0)))
    ice = k.chuck(1.5, seed, .5, .82, 2.2, 'ice', 420, .7)
    blow = k.silence(2.4)
    k.put(blow, edge, 0, 1)
    k.put(blow, ice, 0, 1)
    k.put(x, k.shape(k.drive(blow, 1.9), 1.9), HIT, 1.25)
    # The floor goes: the deepest and longest fall of all.
    k.put(x, drop((96, 110, 82)[take], 24, 1.1, 2.3, 3.6), HIT, (.5, .62, .42)[take])
    # The hall: the note frozen, a fourth and a semitone beside itself.
    held = k.collider(2.2, seed + 1, source=np.pad(blow[:, :int(1. * k.RATE)], ((0, 0), (0, int(1.2 * k.RATE)))), WIPE=.45, WIDTH=.3, STICK=2)
    choir = k.silence(2.3)
    for i, (rate, side) in enumerate(((.75, -.8), (.5, .8), (.53, 0), (1.06, -.3))):
        voice = smear(held if np.max(abs(held)) > 0 else blow, seed + i, 2.2, 27, rate, rate * .985, .21, .15)
        k.put(choir, voice, 0, (.9, 1, .7, .35)[i], pan=side)
    choir = phase(k.tilt(choir, low=110, high=4600), 700, 3200, .85)
    k.put(x, choir, HIT + .1, (1.3, 1.6, 1.1)[take], env=((0, 0), (.5, 1), (1.6, .75), (2.2, 0)))
    breath = k.csound(3, 1.3, 210, 330, .1, 900, 2600, seed + 9, .8)
    k.put(x, k.tape(k.tilt(breath, low=700, high=5200), seed, sag=(30, 5), wow=(2, 1), drive=1.6, head=5200)[:, :int(1.3 * k.RATE)], HIT + .85,
          .4, pan=((0, .9), (1.3, -.9)), env=((0, 0), (.9, 1), (1.25, .2), (1.3, 0)))
    return finish(x, seed, (.7, .55, .9)[take], 2.8, .0004, .62)


CUES = {'entrance_weaver': weaver, 'entrance_parallax': parallax, 'entrance_cortex': cortex, 'entrance_pale': pale}
