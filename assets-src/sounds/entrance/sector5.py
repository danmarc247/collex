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


CUES = {'entrance_weaver': weaver, 'entrance_pale': pale}
