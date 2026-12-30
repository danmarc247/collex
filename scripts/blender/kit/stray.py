"""The plain flying enemy, for places where no Sector body is loaded: a cracked housing in two halves that slipped apart
round one lit slit, torn leads below, and three corners of a red aiming frame; the fourth is gone.

src/game/view/actors/drones.ts moves the finishes apart: `hull` breathes, `lead` trails, `core` flares before a strike,
`frame` stays rigid. Origin in the middle of the body."""
import paints
from bench import *

paints.PAINTS.update({
    'hull': ('Casing', 0x50555b, .33, .36, .1),
    'lead': ('Filament', 0x8b9096, .43, .45, .12),
    'core': ('Nucleus', 0xffffff, 1.6, .1, .1),
    'frame': ('Alarm', 0xff2442, 1.8, .24, .15),
})


def slab(x, thick, rows):
    """Half of the housing, a thick upright slab: rows of (height, back, front), wedged towards the front."""
    grid('hull', [[(x - thick, y, back + 40), (x - thick * .4, y, back), (x + thick * .6, y, back), (x + thick, y, back + 60), (x + thick * .5, y, front), (x - thick * .5, y, front)] for y, back, front in rows])


def stray(name, near):
    begin(name)
    with at(130, 40, -30, rz=-.16, ry=.1):
        slab(0, 86, [(-230, -60, 210), (-120, -250, 330), (120, -300, 260), (300, -190, 40)])
    with at(-120, -20, 40, rz=.1, ry=-.06):
        slab(0, 74, [(-290, -120, 60), (-90, -270, 300), (140, -230, 340), (210, -90, 200)])
    with at(8, 20, 40, rz=.07):
        grid('core', [[(-13, y, -120), (13, y, -120), (13, y, 270), (-13, y, 270)] for y in (-150, 130)])
    # The torn leads drag behind it.
    leads = [((-120, -120, -220), (-170, -190, -420), (-130, -330, -560)), ((150, -60, -300), (190, -90, -470), (150, -160, -640)),
             ((40, -160, -160), (30, -330, -290), (70, -430, -330))]
    for i, points in enumerate(leads if near else leads[:2]):
        hose(points, 17 - 3 * (i % 2), 5 if near else 3, 5 if near else 2, 'lead')
    # Three corners of the frame.
    for sx, sy in ((-1, 1), (1, 1), (1, -1)):
        for w, h, x, y in ((180, 10, 372, 342), (10, 130, 462, 282)):
            grid('frame', [[(sx * x - w / 2, sy * y + k, 184), (sx * x + w / 2, sy * y + k, 184), (sx * x + w / 2, sy * y + k, 194), (sx * x - w / 2, sy * y + k, 194)] for k in (-h / 2, h / 2)])


stray('stray', True)
stray('small_stray', False)
