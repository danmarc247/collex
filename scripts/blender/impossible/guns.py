"""What every long gun keeps: the pistol grip at the origin and a place for the left hand at x 255."""
from kit import *


def stock_hand(b):
    """Pistol grip with trigger. The right palm is the origin."""
    b.loft("rubber", [(-98, -46, 0, 25, 17, 3), (-84, -43, 0, 26, 21, 3), (-40, -26, 0, 22, 20, 2.8), (0, -12, 0, 24, 21, 2.8), (34, -2, 0, 32, 25, 3)], 8, 4, axis="y",
           cuts=[c for i in range(5) for c in b.cutter(lambda: b.box("rubber", (-30 + i * 7, -72 + i * 17, 0), (70, 3.6, 70), 0, (0, 0, -.14)))])
    b.tube("iron", [(18, 12, 0), (24, -28, 0), (56, -42, 0), (90, -32, 0), (98, 12, 0)], 5, 4, 6)
    b.tube("steel", [(46, 14, 0), (54, -6, 0), (47, -24, 0)], lambda t: 5.5 - 2.5 * t, 4, 3)


def left_hand(b, y=18, x=255, r=21):
    b.loft("rubber", [(x - 62, y, 0, r * .7, r * .8, 3), (x - 44, y, 0, r, r * 1.05, 3), (x + 40, y, 0, r * .95, r, 3), (x + 62, y + 2, 0, r * .6, r * .7, 3)], 8, 3, bevel=1,
           cuts=b.cutter(lambda: [b.box("rubber", (x - 40 + i * 11, y - r, 0), (4, 16, 80), 0) for i in range(8)]))
