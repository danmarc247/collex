# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Missing entry | `tests/unit/content/modelOrigins.test.ts` | Collex-otsx.1 | Passed 2026-12-30 |
| Print on a face | `tests/unit/level/objectWear.test.ts` | Collex-otsx.4 | Passed 2026-12-30 |
| Lit edges | `tests/unit/level/objectGrain.test.ts` | Collex-otsx.2 | Passed 2026-12-30 |
| Same outline far away | `tests/unit/view/kit/equipmentParts.test.ts` | Collex-otsx.4 | Passed 2026-12-30 |
| Flooded slab beside a dry one | `tests/unit/view/brokenPlates.test.ts` | Collex-otsx.5 | Passed 2026-12-30 |
| Baked centrepiece | `tests/browser/landmarks.browser.test.ts` | Collex-otsx.5 | Passed 2026-12-30 |
| Look at a centrepiece | `tests/unit/game/reviewLandmarks.test.ts`, `tests/unit/game/reviewCentrepieces.test.ts` | Collex-otsx.5 | Passed 2026-12-30 |
| Files of a boss | `tests/unit/actors/bossFiles.test.ts`, `tests/unit/actors/paintedBosses.test.ts`, `tests/unit/engine/vertexBuffers.test.ts` | Collex-otsx.6 | Passed 2026-12-30 |
| A boss with its paint in maps | `tests/unit/actors/paintedBosses.test.ts` | Collex-otsx.6 | Passed 2026-12-30 |
| On a white floor | `tests/browser/bossLook.browser.test.ts`, `tests/browser/hallMirror.browser.test.ts` | Collex-otsx.6 | Passed 2026-12-30 |
| On a dark floor | `tests/browser/bossLook.browser.test.ts` | Collex-otsx.6 | Passed 2026-12-30 |
| Low tier | `tests/browser/bossMapsAway.browser.test.ts`: no detail maps listed for the Zone or fetched by the model, shade from the corners | Collex-otsx.6 | Passed 2026-12-30 |
| Maps do not load | `tests/browser/bossMapsAway.browser.test.ts`: detail maps gone, same picture as on the low tier; whole paint gone, the boss still draws | Collex-otsx.6 | Passed 2026-12-30 |

Open:

- Closing check: the test does not look for models left in the old state; task 3.1 is open.
- Object beside an enemy: `tests/unit/level/objectColours.test.ts` covers furniture and centrepieces, `tests/unit/level/stationColours.test.ts` stations (passed 2026-12-30). Weapons are not covered: their one sheet serves every Zone, and measured over the surface several pass the limits of furniture in the coldest Zones (the carried rebar has 18 % above the accent of Splintered Web).
- Same replay: no replay from before the replacements was recorded, so no test can compare with it.
- Full fight: not measured.

## Stations, lamps, traps and floor devices (tasks 2.3 and 2.4, first delivery)

- Space, triangle limits, far versions, light of every rebuilt part: `tests/unit/view/kit/equipmentParts.test.ts` against `scripts/blender/kit/footprints.json`
- Soft normals of bent parts: `tests/unit/view/kit/softNormals.test.ts`
- Four counters share one picture and one material: `tests/unit/view/stationAtlas.test.ts`
- Download of every place: `tests/unit/content/sectorCompleteness.test.ts`
- Look: Debug → REVIEW `service-*`, pictures in `review/2026-12-30/stations/pass2/{before,after}`

Open for the second delivery: shared furniture, service drops, training targets and the Zone centrepieces.

## Centrepieces and furniture (task 2.4, second delivery)

- Locker, office chair and cart keep their space and limits: `tests/unit/view/kit/equipmentParts.test.ts`
- Every jump stands beside its piece, the jump to the rack turns the camera: `tests/unit/game/reviewCentrepieces.test.ts`
- Download of the Zones with a new centrepiece: `tests/unit/content/sectorCompleteness.test.ts`
- Look: Debug → REVIEW `service-centre-*`, `service-locker`, `service-cart`, `service-rack`; pictures in `review/2026-12-30/stations/centre/{before,after}`

## Centrepieces of nine places (task 2.4)

- One draw, five different pictures, nothing hidden behind it: `tests/browser/landmarks.browser.test.ts`
- Every jump stands beside its piece: `tests/unit/game/reviewLandmarks.test.ts`
- Look: Debug → REVIEW `landmark-*`; pictures in `review/2026-12-30/renewal/round5`

## Weapons in every hand and drops (task 2.2, three deliveries)

- Reach, handles and triangle limit of every weapon, reach of what enemies carry, lit part of every drop, one shared sheet, size of the maps: `tests/unit/actors/arsenal.test.ts`
- Size, triangle limit and lit part of the four support machines: `tests/unit/actors/arsenal.test.ts`, `tests/browser/supportRoles.browser.test.ts`
- Rack, mounts and finishes with the new models: `tests/unit/engine/{hubWeaponRack,weaponMounts,fieldAssets}.test.ts`, `tests/unit/ink/finishes.test.ts`
- Origin of every weapon: `tests/unit/content/modelOrigins.test.ts`
- Look: Debug → REVIEW `arsenal-*` (`-carried`: enemy weapons, `-floor`: drops), `service-rack`, `support-roles`; pictures in `review/2026-12-30/arsenal/{before,after,round2,round3}`

The caller opens its stack of slats while it calls: `tests/unit/actors/supportGear.test.ts`, REVIEW `support-roles`; all four beside each other, standing still: REVIEW `arsenal-support`, `review/2026-12-30/arsenal/round4`.
What the player wears (head, gloves, boots, lanyard, chassis pieces): `scripts/blender/kit/gear.py`, origins in `tests/unit/content/modelOrigins.test.ts`, REVIEW `vanguard`, `arc`, `optic`.

Marks of rank (an elite has one tall sheared plate, the guard of a floor a wrecked antenna fan; elite drones have one too): `tests/unit/actors/ornaments.test.ts`, REVIEW `ranks-noir`, `ranks-foundry`, `ranks-gallery`, `ranks-white`, `ranks-abyss`, pictures in `review/2026-12-30/arsenal/round5/{before,after}`.
What rare and better pieces add to K-04's outline: `scripts/blender/kit/gear_rare.py`, `tests/unit/actors/ornaments.test.ts`, REVIEW `gear-rare` against `gear-common`.

## Hanging figures (task 2.5)

- Origin, no reconstruction left: `tests/unit/content/modelOrigins.test.ts`
- Look: Debug → REVIEW `hanging-slices`, `hanging-shards`; pictures in `review/2026-12-30/arsenal/round4/{before,after}`, slices now in `review/2026-12-30/arsenal/round5`

## Main boss of Sector IV

- One drawing, place in the maps, size and colours of the maps, polished and dull parts: `tests/unit/actors/paintedBosses.test.ts`
- Skeleton, clips, triangles, feet on the floor: `tests/unit/actors/bossFiles.test.ts`
- Width against the hit volume, movement, hits, dark body: `tests/browser/bossLook.browser.test.ts`
- The sphere mirrors a white hall, stays mostly black, nothing on dark floors: `tests/browser/hallMirror.browser.test.ts`
- Look: Debug → REVIEW `white-boss-fight`, `motion-boss-colossus`, `entrance-coral`; pictures in `review/2026-12-30/bosses/colossus`

Open: the measured full fight.

## Main boss of Sector V

- One drawing, place in the maps, size and colours of the maps, polished and dull parts: `tests/unit/actors/paintedBosses.test.ts`
- Skeleton, clips, triangles, feet on the floor: `tests/unit/actors/bossFiles.test.ts`
- Width against the hit volume, movement, hits, bright enough on a dark floor: `tests/browser/bossLook.browser.test.ts`
- Look: Debug → REVIEW `boss-wraith`, `motion-boss-wraith`, `entrance-parallax`; pictures in `review/2026-12-30/bosses/wraith`
