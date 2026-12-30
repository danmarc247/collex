"""Finishes of the bench and their names in foundry.kit. The Zone gives the colour (harmony/finishes.ts): the largest
surface takes `base`, `bare` the metal, `ink` and `rubber` the ink while they stay small, `mark` the accent."""

PAINTS = {
    'shell': ('Parkerised', 0x414850, 0, .42, .62),
    'cover': ('Phosphate', 0x556573, 0, .54, .48),
    'ink': ('Anodised', 0x232329, 0, .52, .62),
    'rubber': ('Woven', 0x0e1014, 0, .83, .04),
    'bare': ('Nickel', 0xb1b8bf, 0, .29, .88),
    'glass': ('Coated glass', 0x17404c, 0, .09, .6),
    'mark': ('Safety', 0x9f682d, 0, .48, .23),
    'ceramic': ('Vitroceramic', 0xaca99c, 0, .31, .1),
    'gloss': ('Carbon glass', 0x090d12, 0, .07, .68),
    'board': ('Formwork', 0x7a6a55, 0, .79, .05),
    'rock': ('Cement', 0x6d6f70, 0, .92, 0),
    'lamp': ('Circuit', 0xffffff, 1, .26, .04),
    'lift': ('Lift', 0xffb347, 3.8, .23, .1),
    'signal': ('Phosphor', 0xffffff, 1, .47, .05),
    'pilot': ('Meter', 0xffb347, 1.8, .22, .05),
    'arc': ('Arc', 0x5be8fc, 2.1, .19, .1),
    'fire': ('Fume', 0xff9c45, 1.2, .52, .04),
    'danger': ('Lacquer', 0x86182a, 0, .26, .26),
}
