# Design: Zone points of interest

Skills: `level-generation`, `game-systems`, `ui-input-accessibility`.

The rigged offer uses the game's third pillar: the staging shows, and the player takes the bait knowingly. It reuses `fellFor` and Friction.

The markers use the provider registry of the minimap (`registerMapMarkerProvider`), which exists and has no provider yet.

Zone 1 stays free of extras because it teaches the basics.

## Decisions while building (24 December 2026)

- **Placement** is a last step after the generator (`src/sim/level/pointsOfInterest.ts`), called only from `buildSector1Floor`. It has its own random source, so no other layout changes.
- **Walking distance** counts from the nearest cell of the shortest path to the point.
- **Store guards** are a pack that already stands in the room. Without such a pack the floor gets an offer.
- **The ambush** is the nearest movable pack of the floor, with at least one elite. It is planned with the floor but enters it only when the item is taken: enemies see 9 m far, so a pack within 12 m would wake before the player decides. The clearance gauge leaves it out, and it pays no XP, because every Zone pays a fixed amount.
- **Items** of both kinds are at most tier 3, or the character's limit if that is lower.
- **A full bag** leaves the offer untouched and wakes nothing.
- **Once per run** uses the saved list of opened containers, with the prop's own place in the level.
