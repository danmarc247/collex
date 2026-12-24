# Design: Zone points of interest

Skills: `level-generation`, `game-systems`, `ui-input-accessibility`.

The rigged offer uses the game's third pillar: the staging shows, and the player takes the bait knowingly. It reuses `fellFor` and Friction.

The markers use the provider registry of the minimap (`registerMapMarkerProvider`), which exists and has no provider yet.

Zone 1 stays free of extras because it teaches the basics.

## Decisions while building (24 December 2026)

- **Placement** is a last step after the generator (`src/sim/level/pointsOfInterest.ts`), called only from `buildSector1Floor`. It has its own random source, so no other layout changes.
- **In plain sight**: the play camera starts every floor at 45 degrees, so a wall on that side can hide the point. Measured on 1,800 trial floors (200 seeds, every floor), a wall hid more than a third of the sign on 23.8 % of the stores and 25.4 % of the offers. `src/sim/level/playView.ts` now tests the cells between the point and the camera against the height of the walls, without knowing the camera itself; a unit test keeps its three numbers equal to the real camera and walls. Places no wall hides are preferred, first inside a room and then between rooms; without one the earlier choice stays. Afterwards it was 0.2 % and 0.0 %. The player can turn the camera, so other angles are not covered. Compared before and after on 12 seeds, the deployed floors of the 13 other campaign Zones are identical.
- **Walking distance** counts from the nearest cell of the shortest path to the point.
- **Store guards** are a pack that already stands in the room. Without such a pack the floor gets an offer.
- **The ambush** is the nearest movable pack of the floor, with at least one elite. It is planned with the floor but enters it only when the item is taken: enemies see 9 m far, so a pack within 12 m would wake before the player decides. The clearance gauge leaves it out, and it pays no XP, because every Zone pays a fixed amount.
- **Items** of both kinds are at most tier 3, or the character's limit if that is lower.
- **A full bag** leaves the offer untouched and wakes nothing.
- **Once per run** uses the saved list of opened containers, with the prop's own place in the level.
