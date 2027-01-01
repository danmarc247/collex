"""Small wall machines. The moving parts pivot around local zero, 1.38 m up the wall."""
from math import tau
from bench import at, begin, bolt, box, hose, lathe, plate


def block(paint, x, y, z, w, h, d=28):
    with at(x, y, z):
        box(paint, w, h, d, edge=min(6, d/4), wear=.25)


def disc(paint, radius, z, depth, sides=18):
    lathe(paint, [(z, radius), (z + depth, radius)], sides, axis='z')


def case(name, outline):
    begin('shift_' + name, suspended=True)
    with at(z=-144):
        plate('shell', outline, 142, 12, most=480)
    for x in (-184, 184):
        bolt(x, -245, 0, 15, 11)


# A reader with a punched tape feeding into a take-up reel.
case('reader', [(-245, -400), (238, -400), (238, 191), (140, 284), (-245, 284)])
block('ink', 0, -315, 21, 390, 118, 52)
block('pilot', 72, -314, 54, 158, 23)
block('mark', -167, -188, 26, 34, 215)
for y in range(-257, -110, 31):
    block('ink', -167, y, 44, 18, 12, 9)
disc('ink', 195, 0, 45)
begin('shift_reader_drive', suspended=True)
disc('bare', 214, 48, 23, 24)
for i in range(5):
    with at(rz=tau*i/5):
        with at(y=127):
            disc('ink', 53, 71, 6, 9)
        if i == 0:
            block('pilot', 0, 193, 73, 42, 34, 8)
disc('shell', 51, 72, 29, 8)
disc('signal', 21, 101, 7, 8)

# A double-acting press with a heated die.
case('press', [(-225, -326), (225, -326), (225, 358), (-225, 358)])
for x in (-163, 163):
    block('bare', x, 12, 42, 32, 481, 47)
for y in (-186, 233):
    block('ink', 0, y, 53, 425, 81, 118)
block('pilot', 0, -134, 64, 194, 27, 86)
block('mark', 0, 304, 9, 322, 25)
begin('shift_press_drive', suspended=True)
block('bare', 0, 123, 46, 84, 232, 60)
block('cover', 0, 0, 63, 345, 90, 103)
for x in (-106, 0, 106):
    with at(x, 0, 119, rz=-.4):
        box('signal', 42, 78, 13)

# A faceted inspection lens, with a bright reflection travelling round its rim.
case('lens', [(-252, -191), (-143, -333), (143, -333), (252, -191), (252, 168), (0, 312), (-252, 168)])
disc('bare', 236, 0, 42, 12)
disc('gloss', 206, 41, 12)
for x in (-63, 0, 63):
    block('signal', x, -280, 9, 39, 20)
begin('shift_lens_drive', suspended=True)
for i in range(6):
    with at(rz=tau*i/6):
        with at(38, 124, 69, rz=.48):
            box('glass' if i%2 else 'cover', 121, 55, 23)
        if i < 2:
            block('arc', 0, 185, 66, 66, 12, 16)
disc('arc', 47, 55, 12, 8)

# A porcelain strip scanner over a registration card.
case('scanner', [(-214, -347), (214, -347), (214, 269), (138, 345), (-214, 345)])
block('ceramic', 0, 37, 19, 364, 490, 47)
for i in range(7):
    block('ink', -27, 165-i*48, 45, 196 if i%3 else 82, 13, 9)
block('danger', 115, 122, 46, 31, 119, 12)
block('ink', 0, -274, 24, 289, 49, 53)
begin('shift_scanner_drive', suspended=True)
block('bare', 0, 0, 75, 397, 59, 38)
block('arc', 0, -18, 98, 320, 13, 12)

# A salvaged pressure dial with a crooked drain and a trembling needle.
case('gauge', [(-221, -309), (188, -309), (241, 130), (97, 234), (-213, 203)])
hose([(-142, -227, 7), (-216, -550, 76), (89, -688, 81), (128, -323, 29)], 20, 6, 4)
disc('danger', 211, 0, 49)
disc('ceramic', 179, 49, 8)
for i in range(-4, 5):
    with at(rz=i*.46):
        block('danger' if i < -2 else 'ink', 0, 138, 62, 18, 40, 10)
block('pilot', 0, -256, 21, 106, 22)
begin('shift_gauge_drive', suspended=True)
block('ink', 0, 47, 82, 20, 193, 18)
disc('bare', 33, 91, 14, 8)
