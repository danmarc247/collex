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
