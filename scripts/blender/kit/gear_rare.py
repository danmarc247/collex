"""What rare and better pieces add to the gear of gear.py: one larger change of the outline per slot, with one polished shell.

Mounted at the same places by src/game/view/actors/heroLoadout.ts. The visor and both hands stay free. Finish `polish`
catches the light of the lamps (smooth, no metal); `tier` takes the colour of the item's tier."""
from math import pi

import paints
from bench import *
from gear import arc, slab

paints.PAINTS['polish'] = ('Lustre', 0x8b9096, 0, .13, 0)


# ---- head: a long blade swept back over one ear, a short stump of its twin
begin('head_rare')
with at(160, 24, -40, ry=pi / 2, rx=-.1):
    # x runs backwards, y up
    plate('polish', [(-30, -26), (40, -34), (150, 22), (262, 96), (176, 82), (150, 98), (60, 58), (-22, 34)], 16, 6, .3, most=0, back=True)
    slab('tier', [(20, -8), (118, 36), (112, 46), (16, 6)], 15, 18, 1, 0)
    plate('ink', [(-8, -50), (66, -56), (128, -14), (60, -18)], 9, 3, .3, most=0, back=True)

# ---- chest: a blade that stands up behind the free shoulder, sheared, its tip slipped aside
begin('chest_rare')
with at(-150, 1380, -128, rz=.42, rx=-.2):
    plate('polish', [(-40, -40), (30, -52), (56, 110), (44, 232), (4, 206), (-30, 226), (-52, 96)], 16, 6, .3, most=0, back=True)
    slab('tier', [(-26, 150), (38, 158), (38, 174), (-26, 166)], 15, 18, 1, 0)
    with at(-26, 250, 4, rz=.1):
        plate('polish', [(-28, 0), (8, -20), (48, 4), (50, 70), (24, 150), (-8, 78), (-34, 70)], 14, 5, .3, most=0, back=True)
    plate('ink', [(-62, -70), (52, -80), (60, 10), (-58, 24)], 9, 3, .2, most=0, back=True)

# ---- gloves: a guard that runs past the elbow, split into two tongues
begin('gloves_rare')
with at():
    arc('polish', 96, 184, [(-40, 76), (40, 88), (130, 108), (214, 104)], 12, 3, skew=12)
    arc('ink', 184, 232, [(-6, 72), (60, 80), (124, 90)], 10, 2, skew=12)
    arc('tier', 112, 166, [(30, 90), (46, 92)], 6, 2, skew=2)

# ---- boots: a knee plate drawn out to one side, and a spur of plate behind the calf
begin('boots_rare')
with at(0, 0, 62, rx=-.12):
    plate('polish', [(40, 58), (74, 122), (66, 214), (20, 166), (-36, 178), (-58, 108), (-30, 56)], 20, 7, .3, most=0, back=True)
    part('tier', [(-34, 98, 20.6), (44, 108, 20.6), (44, 116, 20.6), (-34, 106, 20.6)], [(0, 1, 2, 3)])
with at(0, 0, -58, ry=pi / 2):
    plate('polish', [(0, -80), (84, -20), (146, 112), (66, 58), (0, 74)], 14, 5, .5, most=0, back=True)

# ---- badge: a long strip of film torn off below it
begin('lanyard_rare')
with at(-16, -112, -4, rz=.1):
    plate('gloss', [(16, -96), (20, 76), (-18, 78), (-20, -58), (-6, -76), (2, -118)], 7, 2, .2, most=0, back=True)
    for j in range(4):
        slab('tier' if j != 2 else 'ink', [(11, 44 - j * 34), (11, 58 - j * 34), (-10, 60 - j * 34), (-10, 46 - j * 34)], 6, 9, 1, 0)
