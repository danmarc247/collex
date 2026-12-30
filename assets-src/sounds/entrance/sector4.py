"""Sector IV: ink and torn strips on white. Fibre, wet ink, something that grows."""
from shell import HIT, LENGTH, drop, finish, k, np, phase, smear, swell, widen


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


CUES = {'entrance_coral': coral}
