"""Sector III: chrome. Thin bright metal, glass tubes, too much current."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, ring, smear, swell


def regulator(seed, take):
    """The lamps charge up past their limit, strike, and the chrome keeps singing while the current sinks."""
    x = k.silence(LENGTH)
    whine = k.csound(5, HIT, 110, (1500, 1200, 1580)[take], .04, 9, .5, seed, 61)
    k.put(x, k.tilt(whine, low=240, high=6500), 0, .5, pan=((0, .9), (HIT, -.2)), env=((0, .12), (.36, 1), (HIT - .01, .7), (HIT, 0)))
    bell = ring((173, 196, 156)[take], (1, 1, .25), (1.83, .8, .2), (3.07, .7, .16), seed=seed, die=.25)
    glass = k.chuck(1.4, seed, .3, (1.3, 1.5, 1.15)[take], 1.7, 'glass', 700, .8)
    blow = k.silence(2.2)
    k.put(blow, bell, 0, 1)
    k.put(blow, glass, 0, .9)
    k.put(x, swell(blow, seed, low=400), 0, .6)
    k.put(x, k.shape(k.drive(blow, 2.6), 1.8), HIT, 1.35)
    k.put(x, drop(150, 41, .2, 1.1, 2.4), HIT, .4)
    # Strikes of the tubes, each on another side, then the mains.
    for i, at in enumerate((0, .09, .21, .37, .62)):
        arc = k.csound(8, .16, 97, .2, 1500 + 420 * i, 5, 2800, seed + i)
        k.put(x, k.drive(arc, 4), HIT + at, 1.1 * .86 ** i, pan=(-.9, .8, -.5, .95, -.8)[i], env=((0, 1), (.12, .6), (.16, 0)))
    mains = k.csound(8, 1.7, 48.5, .03, 390, 5, 1900, seed + 40)
    k.put(x, phase(k.tilt(mains, low=70, high=5200), 5200, 420), HIT + .16, (1.1, .9, 1.3)[take], env=((0, 0), (.1, 1), (1.1, .6), (1.7, 0)))
    shards = k.collider(1.3, seed, R0=240, R1=6, TUNE=1.55, HOLD=16000, DECAY=1.5, COMB=.0027)
    k.put(x, k.tilt(shards, low=1200), HIT + .03, .42)
    sing = smear(k.tilt(blow, low=500), seed, 1.9, 31, 1.02, .94, .14, .2)
    k.put(x, k.tilt(sing, low=600, high=7000), HIT + .2, .5, pan=((0, -.6), (1.9, .6)), env=((0, 0), (.3, 1), (1.9, 0)))
    x = echo(x, .137, (.3, .42, .24)[take], 4, 5200)
    return finish(x, seed, .32, 1.8, .0012, .8)


CUES = {'entrance_regulator': regulator}
