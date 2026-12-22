# Design

## Options

- **(a) Glow only from the light above a level.** One line in the shared high pass; white floors and paint stop glowing, lamps keep most of their glow. Chosen.
- (b) No glow in white zones. Does not help on bright paint in the other zones, and lamps in Sector IV would look dead.
- (c) Glow only from emissive materials (a second render target). Exact, but costs bandwidth in every frame, and beams and particles without emissive light would lose their glow.
- (d) Darker white zones. Changes the character of Sector IV and leaves the paint as it is.

## How the level was chosen

Contrast of the attack marker in the finished picture, median around the ring, at five levels (0 is today's glow):

| Zone and ground | 0 | 0.96 | 1.4 | 1.8 | 2.4 |
|---|---|---|---|---|---|
| Sector II, yellow paint | 1.7 | 2.1 | 2.4 | 2.9 | 3.9 |
| Sector II, white paint | 1.8 | 2.5 | 3.2 | 4.4 | 8.8 |
| Sector IV, yellow paint | 1.7 | 2.4 | 3.0 | 4.0 | 6.7 |
| Sector IV, bare floor | 1.9 | 3.5 | 6.4 | 11.2 | 14.4 |
| Finale, white paint | 1.8 | 2.9 | 4.8 | 8.5 | 13.4 |

2.4 is the first level at which every ground passes 3 to 1.

The strongest colour channel is compared with the level, not the luminance. A cyan or red lamp has a low luminance and would lose its glow otherwise.

The table above was measured with a level that could be changed at run time. The finished code (this change merged with `attack-marker-contrast`) was then measured in one zone of each Sector and in the finale: every median is at least 3.9 to 1, see the design of `attack-marker-contrast`.

## Lamps, signs and screens

Neon signs and screens have a brightness of 1.5 to 3, no more than a floor under a floodlight, so the level alone took their halo away. The light that the glow adds to the picture fell to 34 % in `corroded_noir`, 19 % in `sodium_lightbox` and 39 % in Outpost I. Options:

- (a) A lower level. At 1.8 yellow paint in Sector II misses 3 to 1, and the signs gain little.
- (b) A stronger glow above the level. Signs below the level still get nothing.
- (c) Brighter signs. They would turn white and lose their colour.
- (d) A second render target for the light of the lamps. Exact, but costs bandwidth in every frame.
- **(e) A mark in the alpha of the scene picture.** Solid surfaces write 1 there and nothing reads it after the glow. The materials with lamps write 17 where they shine by themselves, and the high pass uses the level 0 there. Chosen. The mark is high because light pools, rain and sparks add their own alpha to a floor.

With the marks the same places keep 64 %, 55 % and 77 %. The rest is the glow of bright floors and walls, which is meant to go; the signs and lamps themselves look as before.

Not marked: glowing parts of enemies, weapons and effects. Effects are mostly brighter than the level.

The contrast of the attack marker was measured again with the marks, in the same six zones and places (merge 86f088da). Every median is at least 3.9 to 1, the same as without the marks: no marker stood in the halo of a lamp.
