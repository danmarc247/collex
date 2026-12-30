"""Sector I: ochre plates bolted over an open frame. Sheet metal, dust, bolts."""
from shell import HIT, LENGTH, drop, finish, k, np, smear, swell, widen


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


CUES = {'entrance_auditor': auditor}
