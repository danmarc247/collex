# Design

## What counts as critical
One hit that takes at least 18 % of maximum health, or that takes health from above 25 % to below it. Ticks of ailments and hazards count only through the second rule, otherwise a burn would disturb the picture all the time. The rule is a pure function in the simulation, next to `recordDamage`. The final numbers are set from bot runs: about one to four disturbances in a boss fight.

## The seven disturbances
| Damage kind | Whole picture | Length |
|---|---|---|
| melee | jolts along the blow, wide horizontal slabs slip and snap back | 0.5 s |
| shockwave | a ring of bent picture runs from the hit to the edges | 0.8 s |
| laser | a thin burnt line across the screen, columns smear away from it | 0.6 s |
| projectile | a small hole of displaced blocks at the hit that closes | 0.5 s |
| explosion | the picture is thrown apart into large blocks and settles | 1.0 s |
| hazard | rows drift sideways like a lost signal, slow jitter | 0.8 s |
| ailment | the image sags and runs down in columns, torn colour | 1.0 s |

Torn colours come from the palette of the Zone (owner, answer 3a).

## Where it lives
A step of the existing picture chain, on the branch that already runs only while an effect is active. At rest it costs nothing. All seven share one displacement: a function of screen position, seed and progress returns an offset, and the scene is read once more at that place. Interface and text are HTML over the picture and stay sharp and readable; the HUD frame gets a jolt of at most 4 px.

## Rules
- One at a time. A new critical hit within 1.5 seconds of the last start is ignored.
- Displacement only, no brightness change: the flash limit of `photosensitive-safety` stays with the existing red flash.
- The strongest displacement comes in the first 0.12 s, then it decays, so that attack warnings can be read again after 0.25 s.
- Reduce flashing and Reduced motion: no disturbance, only a still, thin torn rim for the same time.
- A setting *Screen glitch on heavy hits* (full, half, off).
- Test mode: progress comes from the simulation tick, so pictures repeat.
