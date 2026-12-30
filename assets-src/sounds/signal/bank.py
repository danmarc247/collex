"""New versions of the ten weakest one-shots of the bank, found with scripts/sound/rank.py. Same names, same jobs.

One channel, because the game places each at its spot. Blows and hurt cries are short: they come many times a second.
"""
import numpy as np

import kit as k
from breaks import WARNING
from faults import mono

TIGHT = {'bitrate': '64k', 'low': 40}


def start(name, take):
    seed = sum((i + 1) * ord(c) for i, c in enumerate(name)) + take * 311
    rng = np.random.default_rng(seed)
    return seed, rng, lambda spread=.06: rng.uniform(1 - spread, 1 + spread)


def finish(x, seconds, seed, wet=.34, gate=.27, low=140, loss=.002, warn=True, edge=0.):
    x = x + wet * k.room(k.tilt(x, low=low), .5, seed, loss, .7, gate=gate)
    # `edge` in dB: less wood at 300 Hz, more bite around 5 kHz.
    x = k.tilt(x, dips=((310, .8, -.8 * edge), (5200, 1.3, edge)))
    if warn:
        # Many at once must not cover a wind-up tone.
        x = k.tilt(x, dips=[(hz, width, amount / 2) for hz, width, amount in WARNING])
    return mono(x * k.curve(x.shape[1], (0, 1), (seconds * .5, .8), (seconds, 0)))


def hit_shock(take):
    # The charge goes through: a thump in the body, the arc bites twice, and the target keeps crackling.
    seed, rng, j = start('hit_shock', take)
    x = k.silence(.46)
    k.put(x, k.csound(2, .2, 170 * j(), 46, .05, 3, .001), 0, .8)
    k.put(x, k.chuck(.15, seed, .3, 1.4 * j(), .4, 'flesh', 4200, .7), 0, .7)
    for at, gain in ((.004, 1.), (rng.uniform(.085, .12), .7)):
        bite = k.csound(8, .11, 131 * j(), .22, 1500 * j(), 5, 4300 * j(), seed + int(at * 999))
        k.put(x, k.drive(bite, 5), at, gain, env=((0, 1), (.05, .7), (.1, 0)))
    tail = k.collider(.36, seed, R0=240, R1=22, TUNE=1.7 * j(), HOLD=7000, DECAY=.5, COMB=.0057)
    k.put(x, k.tilt(tail, low=900), .06, .5)
    return finish(k.shape(x, 1.5), .46, seed, edge=5)


def hit_shield_light(take):
    # A skin of force gives and springs back: two combs slide upward over a soft push. No metal in it.
    seed, _, j = start('hit_shield_light', take)
    x = k.silence(.44)
    k.put(x, k.csound(2, .16, 210 * j(), 78, .06, 1.6, .003), 0, .8)
    skin = k.csound(3, .4, 236 * j(), 610 * j(), .22, 700, 5200, seed, .002)
    k.put(x, k.shape(skin, 1.7), 0, 1.)
    k.put(x, k.tilt(k.csound(3, .34, 1310 * j(), 2900, .2, 9000, 2400, seed + 2, .004), low=2600), 0, .8)
    k.put(x, k.tilt(k.csound(4, .12, 9500, 5200, 700, 200, 2, seed, .7), low=4000), 0, .5)
    return finish(k.shape(x, 1.2), .44, seed, wet=.5, gate=.32, edge=8)


def hit_armour_light(take):
    # A blow that only dents: contact, the plate answers, a loose rivet ticks after it.
    seed, rng, j = start('hit_armour_light', take)
    x = k.silence(.4)
    k.put(x, k.chuck(.2, seed, .5, 1.5 * j(), .55, 'hull', 2400, .5), 0, 1.)
    plate = k.csound(1, .36, 231 * j(), .5, 5200, .0008, seed, 1.04)
    k.put(x, k.shape(k.tilt(plate, low=170), 1.6), 0, .75)
    k.put(x, k.csound(2, .14, 170 * j(), 62, .04, 2.4, .001), 0, .8)
    k.put(x, k.tilt(k.csound(4, .07, 10500, 3600, 1500, 500, 5, seed, .4), low=1700), 0, 1.)
    k.put(x, k.tilt(k.chuck(.2, seed + 3, .15, 1.3 * j(), .35, 'glass'), low=2500), .001, .6)
    k.put(x, k.chuck(.07, seed + 5, .2, 3.1 * j(), .3, 'hull'), rng.uniform(.1, .16), .3)
    return finish(k.shape(x, 1.3), .4, seed, wet=.5, loss=.0009, edge=8)


def swing_baton(take):
    # Heavy air with a live tip: the hum bends as it passes, the coil spits once at the turn.
    seed, _, j = start('swing_baton', take)
    long = .42
    x = k.silence(long)
    air = k.csound(4, long, 900 * j(), 3400 * j(), 500, 260, 3, seed, .9)
    swell = ((0, 0), (.05, .35), (.13, 1), (.2, .5), (.34, .08), (long - .02, 0))
    k.put(x, k.tilt(air, low=120), 0, 1., env=swell)
    k.put(x, k.csound(2, .3, 132 * j(), 61, .2, 1.5, .06), 0, .5, env=((0, 0), (.1, 1), (.29, 0)))
    hum = k.csound(5, .36, 118 * j(), 88, .04, 0, .9, seed, 100)
    k.put(x, k.tilt(hum, low=90, high=2600), .02, .42, env=((0, 0), (.1, 1), (.32, 0)))
    k.put(x, k.tilt(k.csound(4, long, 3800 * j(), 8200 * j(), 300, 90, 3, seed + 6, .7), low=2400), 0, .5, env=swell)
    spit = k.csound(8, .07, 140, .4, 1900, 4, 5200 * j(), seed + 3)
    k.put(x, k.tilt(spit, low=1200), .12, .7, env=((0, 1), (.05, 0)))
    return finish(x, long, seed, wet=.3, warn=False, edge=7)


def hurt_runner(take):
    # Meat and cable: a wet punch, then a throat pipe that chokes.
    seed, _, j = start('hurt_runner', take)
    x = k.silence(.36)
    k.put(x, k.chuck(.34, seed, 1.4, 1.25 * j(), 1., 'flesh', 1500, .5), 0, 1.)
    k.put(x, k.csound(2, .13, 150 * j(), 58, .04, 2, .001), 0, .6)
    throat = k.csound(4, .26, 1700 * j(), 420, 95, 38, 11, seed, .12)
    k.put(x, k.tilt(k.drive(throat, 3), low=200, high=4200), .03, .6, env=((0, 0), (.02, 1), (.24, 0)))
    k.put(x, k.tilt(k.csound(4, .06, 8200, 2400, 900, 300, 4, seed + 3, .5), low=1200), 0, .7)
    return finish(k.shape(x, 1.3), .36, seed, wet=.26)


def drafting_hurt(take):
    # A ceramic drone: the shell cracks and its motor loses a step.
    seed, _, j = start('drafting_hurt', take)
    x = k.silence(.4)
    k.put(x, k.chuck(.34, seed, .3, 1.15 * j(), .6, 'glass', 3000, .7), 0, 1.)
    k.put(x, k.csound(2, .09, 240 * j(), 95, .03, 2.5, .001), 0, .55)
    motor = k.csound(5, .3, 760 * j(), 205, .02, 14, .7, seed, 33)
    k.put(x, k.tilt(motor, low=160, high=5200), .03, .42, env=((0, 0), (.015, 1), (.28, 0)))
    return finish(k.shape(x, 1.4), .4, seed, wet=.3, loss=.0008, edge=3)


def warden_hurt(take):
    # A block of ice over a deep chest: one blunt fracture, splinters slide off.
    seed, _, j = start('warden_hurt', take)
    x = k.silence(.48)
    k.put(x, k.chuck(.44, seed, 1.8, .82 * j(), 1.1, 'ice', 2600, .8), 0, 1.)
    k.put(x, k.csound(2, .24, 112 * j(), 41, .09, 2.2, .002), 0, .9)
    crack = k.csound(1, .3, 143 * j(), .28, 2100, .002, seed, .86)
    k.put(x, k.drive(crack, 3), .012, .5)
    chips = k.collider(.36, seed, R0=150, R1=12, TUNE=1.35 * j(), HOLD=16000, DECAY=.8, COMB=.017)
    k.put(x, k.tilt(chips, low=700), .07, .4)
    return finish(x, .48, seed, wet=.4, gate=.34, edge=5)


def vellum_hurt(take):
    # Stretched sheets rip from the frame, and the rest of the rip is sucked back.
    seed, _, j = start('vellum_hurt', take)
    x = k.silence(.42)
    rip = k.csound(4, .2, 5200 * j(), 1300, 190, 48, 4, seed, .2)
    k.put(x, k.tilt(rip, low=220), 0, 1., env=((0, 1), (.09, .7), (.19, 0)))
    k.put(x, k.chuck(.12, seed, 3.2, 1.6 * j(), .5, 'flesh'), 0, .8)
    k.put(x, k.csound(2, .1, 165 * j(), 84, .04, 1.3, .002), 0, .5)
    smear = k.csound(6, .2, 62, .8, 1.5, .034, .9, seed, source=rip)
    k.put(x, k.tilt(smear[:, ::-1], low=300), .2, .55, env=((0, 0), (.17, 1), (.19, 0)))
    return finish(x, .42, seed, wet=.3, edge=9)


def auditor_hurt(take):
    # A cabinet full of relays is struck: a dull case, contacts fall open in a row, the reading breaks off.
    seed, rng, j = start('auditor_hurt', take)
    x = k.silence(.44)
    k.put(x, k.chuck(.34, seed, 1.1, .95 * j(), .7, 'hull', 700, .4), 0, 1.)
    k.put(x, k.csound(2, .14, 128 * j(), 52, .06, 1.9, .002), 0, .6)
    at = .045
    for i in range(5):
        k.put(x, k.chuck(.05, seed + i, .2, (2.5 - .22 * i) * j(), .22, 'hull', 3000, .5), at, .5 - .05 * i)
        at += rng.uniform(.028, .055) * (1 + .18 * i)
    voice = k.csound(5, .24, 330 * j(), 142, .05, 21, .9, seed, 57)
    k.put(x, k.tilt(voice, low=180, high=3400), .02, .45, env=((0, 0), (.01, 1), (.2, .6), (.215, 0)))
    return finish(k.shape(x, 1.3), .44, seed, wet=.2)


def aggro_refractive_suppressor(take):
    # Lenses turn into place: glass under stress climbs in three steps, and the last one locks with weight.
    seed, rng, j = start('aggro_refractive_suppressor', take)
    x = k.silence(1.05)
    base = 118 * j()
    for i, (at, ratio) in enumerate(((0, 1), (.17, 1.31), (.33, 1.83))):
        pane = k.csound(1, .5, base * ratio, .9, 2600 + 900 * i, .003, seed + i, 1.12)
        k.put(x, k.tilt(pane, low=90), at + rng.uniform(0, .02), .55 + .1 * i)
        k.put(x, k.chuck(.16, seed + i, .4, (1.2 + .3 * i) * j(), .5, 'glass', 1200, .4), at, .5)
    beam = k.csound(3, .6, 150 * j(), 505, .2, 500, 4300, seed, .3)
    k.put(x, beam, .06, .75, env=((0, 0), (.38, 1), (.42, .3), (.58, 0)))
    k.put(x, k.chuck(.4, seed + 9, 1.6, .7 * j(), .9, 'hull', 900, .5), .48, 1.1)
    k.put(x, k.csound(2, .4, 98 * j(), 37, .16, 2, .002), .48, .85)
    return finish(x, 1.05, seed, wet=.45, gate=.42, loss=.0016, edge=8)


CUES = {name: (group, 4, score, TIGHT) for group, scores in {
    'hit': (hit_shock, hit_shield_light, hit_armour_light), 'swing': (swing_baton,),
    'enemy': (hurt_runner, drafting_hurt, warden_hurt, vellum_hurt, auditor_hurt, aggro_refractive_suppressor),
}.items() for score in scores for name in (score.__name__,)}
