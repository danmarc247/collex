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
| Closing check | `tests/unit/content/modelOrigins.test.ts`, `tests/unit/view/kit/equipmentParts.test.ts` | Collex-otsx.7 | Passed 2027-01-01. Zero old entries across all three tables. Every published model, part, mesh and triangle list has an owner. |
| Same replay | `tests/unit/sim/replay.test.ts` and the paired runs below | Collex-otsx.7 | Passed 2027-01-01. Six pairs agreed on all gameplay fields after 510 steps. |
| Full fight | `tests/e2e/crowd-performance.spec.ts` and the paired runs below | Collex-otsx.7 | Passed 2027-01-01 on WebGPU. The highest triangle count was 471,513. Peak draw counts were unchanged in each Zone. |
| Object beside an enemy | `tests/unit/level/carriedColours.test.ts`, `tests/unit/level/objectColours.test.ts`, `tests/unit/level/stationColours.test.ts` | Collex-otsx.7 | Passed 2027-01-01. All 21 palettes covered. |

## Palette check

The previous shared sheet left 18% of the rebar above the Splintered Web accent. Carried and thrown hardware now maps the brightness of that sheet or its vertex fallback between the ink and metal of the current Zone. The test samples the whole range. Signal lamps still match the enemy body. Player weapons and loot keep their colours.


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

The full fight measurements are recorded below.

## Main boss of Sector V

- One drawing, place in the maps, size and colours of the maps, polished and dull parts: `tests/unit/actors/paintedBosses.test.ts`
- Skeleton, clips, triangles, feet on the floor: `tests/unit/actors/bossFiles.test.ts`
- Width against the hit volume, movement, hits, bright enough on a dark floor: `tests/browser/bossLook.browser.test.ts`
- Look: Debug → REVIEW `boss-wraith`, `motion-boss-wraith`, `entrance-parallax`; pictures in `review/2026-12-30/bosses/wraith`

## 1 January 2027 — main bosses and crowd

The Leviathan wears a ruptured pressure ring and hanging hull plates (4,994 triangles). The Dreadnought has broken rails over a graphite bunker (4,496 triangles). Both now carry 1024 px normal and mask maps over the existing joint weights. The first boss retains its smaller mask for Sector I. The full body test checks the first three bosses even when an entry is missing its textured flag. The rig, clip list, floor and map checks run in tests/unit/actors/bossFiles.test.ts. Matched frames from the boss-leviathan and boss-dreadnought jumps are under review/2027-01-01/figures/. The earlier Sovereign pairs are under review/2026-12-30/bosses/ochre/. The Sector III and court bodies share the map pipeline described in ../2027-01-01-art-direction-overhaul/verification.md.

## 1 January 2027 — service fittings

The two damaged service returns now use eight finish groups each and retain their wall mounts and floor clearance. The old deck wear exporter was removed. The training targets already use their rebuilt bodies and the retired suit plinth remains absent. See `tests/unit/view/kit/equipmentParts.test.ts` and the model comparison and paired air-steam and repair-outpost-iv frames in `review/2027-01-01/fittings/`.

## 1 January 2027 — kit and replay comparison

Blender 5.3.1 rebuilt the 61 remaining old entries and their distance variants. The near and distant chassis use the same sockets. Their 15 distinct castings total 1,249 and 440 triangles respectively, before repeated limbs. The chair and dispenser pairs keep their deck footprints and their distant versions use 64–111 triangles. Pivoted parts keep the underside faces that the stationary furniture exporter omits. The base exporter also ran against a separate copy of the kit. Compare the old and new pieces in `review/2027-01-01/fittings/{press,canteen,optics}.png`.

The comparison uses the 1 January build with the skyline and melee fixes before the model pass and the 4503 production build after it. Brave WebGPU, RTX 5090, mid, 1920 × 1080, seed 7. Start in god mode, advance 150 frames, spawn ten each of standin, runner, enforcer, heretic and drone at radius 3, advance 60 frames, then hold attack for 300. The second pass sampled triangles on every animation frame. In both passes the only difference in the final snapshots was the renderer triangle counter. The local inputs and logs are in `review/2027-01-01/fights/`.

- Ferrofluid Forge reached 468,121 triangles before and 471,513 after. Both peaked at 148 draws and ended at 44 kills.
- Sub-Deck Media and Corroded Noir each reached 457,261 triangles before and 460,663 after. All four runs peaked at 134 draws and ended at 30 kills. These two looks share the same fixed floor in this test.
- Frame timing remains separate. The uninstrumented post-change fights measured p95 intervals of 31.0, 27.5 and 23.6 ms respectively while other verification ran.
