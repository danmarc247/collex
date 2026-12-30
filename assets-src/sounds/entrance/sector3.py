"""Sector III: chrome. Thin bright metal, glass tubes, too much current."""
from shell import HIT, LENGTH, drop, echo, finish, k, np, phase, ring, smear, swell, widen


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


def warden(seed, take):
    """Three shutters: left, right, and the one in the middle that was meant for you. Behind them something counts."""
    x = k.silence(LENGTH)
    for side, at in ((-1, 0), (1, (.21, .24, .18)[take])):
        run = k.csound(8, .19, 118 + 22 * side, .1, 900, 6, 2400, seed + side)
        k.put(x, k.tilt(run, low=200), at, .5, pan=side * .95, env=((0, .2), (.15, 1), (.19, 0)))
        shut = k.csound(1, .5, 137 + 18 * side, .22, 3300, .0012, seed + 5 + side, 1.0)
        k.put(x, k.drive(shut, 2.5), at + .17, .75, pan=side * .95)
    slam = k.silence(1.8)
    k.put(slam, k.csound(1, 1.6, (74, 66, 83)[take], .7, 2600, .0025, seed + 20, 1.03), 0, 1)
    k.put(slam, k.chuck(1., seed, 1.8, .7, 1., 'glass', 600, .6), 0, .9)
    # A noise gate shuts the slam: a big room, cut off flat.
    big = k.room(k.tilt(slam, low=90, high=6000), 1.4, seed, .001, .9, gate=(.42, .36, .5)[take])
    k.put(x, k.shape(k.drive(slam, 2.8), 1.9)[:, :int(.62 * k.RATE)], HIT, 1.35, env=((0, 1), (.45, .7), (.5, 0)))
    k.put(x, widen(k.unit(big), 1.6), HIT, .7)
    k.put(x, drop(120, 36, .25, .8, 3.), HIT, .42)
    # The gaze goes from pane to pane: one beam, three places, two rounds, sinking.
    for i in range(6):
        beam = k.csound(5, .17, 830 * .93 ** i, 790 * .93 ** i, .004, 1, .35, seed + 30 + i, 130)
        k.put(x, phase(k.tilt(beam, low=300, high=4600), 900, 2600), HIT + .78 + .2 * i, .62 * .93 ** i, pan=(-.95, .95, 0)[i % 3],
              env=((0, 0), (.012, 1), (.13, .8), (.165, 0)))
        lock = k.csound(1, .07, 460, .04, 4200, .0005, seed + 50 + i, 1)
        k.put(x, lock, HIT + .78 + .2 * i, .5, pan=(-.95, .95, 0)[i % 3])
    return finish(x, seed, .22, 1.6, .002, .85)


def ruby(seed, take):
    """A cutting edge runs up the glass, higher and higher, and the whole pane goes in one piece."""
    x = k.silence(LENGTH)
    edge = k.csound(4, HIT, 1300, 7200, 900, 2400, 13, seed, .5)
    k.put(x, k.tilt(edge, low=800), 0, .6, pan=((0, .95), (HIT, -.95)), env=((0, .15), (.42, 1), (HIT, 0)))
    pane = k.silence(2.2)
    # Three chevrons: three bright bodies, a little apart, each tuned above the last.
    for i, at in enumerate((0, .07, .14)):
        body = ring((294, 262, 330)[take] * (1, 1.34, 1.79)[i], (1, 1, .28), (2.76, .8, .2), (5.4, .5, .1), seed=seed + i, seconds=1.8, die=.22)
        k.put(pane, body, at, (1, .85, .75)[i], pan=(-.7, 0, .7)[i])
    k.put(pane, k.chuck(1.2, seed, .4, 1.9, 1.2, 'glass', 900, .9), 0, .9)
    k.put(x, swell(pane, seed, low=600), 0, .5)
    k.put(x, k.shape(k.drive(pane, 2.4), 1.8), HIT, 1.2)
    k.put(x, drop(180, 52, .16, .8, 2.6), HIT, .45)
    fall = k.collider(1.8, seed, R0=1500, R1=14, TUNE=2.4, HOLD=22000, DECAY=1.1, COMB=.0009)
    k.put(x, k.tilt(fall, low=1800), HIT + .06, (.75, .6, .9)[take], env=((0, .4), (.1, 1), (1.8, 0)))
    # A flanger that dives through the ring of the pane, twice.
    dive = smear(k.tilt(pane, low=400), seed, 2., 29, 1., .5, .15, .22)
    dive = np.concatenate([phase(dive[:, :int(.8 * k.RATE)], 6500, 500), phase(dive[:, int(.8 * k.RATE):], 5200, 300)], axis=1)
    k.put(x, widen(k.tilt(dive, low=260, high=8200), 1.5), HIT + .16, .85, env=((0, 0), (.15, 1), (1.4, .6), (1.95, 0)))
    return finish(x, seed, (.3, .4, .22)[take], 2.4, .0008, .6)


CUES = {'entrance_regulator': regulator, 'entrance_warden': warden, 'entrance_ruby': ruby}
