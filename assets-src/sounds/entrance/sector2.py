"""Sector II: cobalt press. Hydraulics, cast iron, weight."""
from shell import HIT, LENGTH, drop, finish, k, np, phase, smear, swell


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


CUES = {'entrance_arbiter': arbiter}
