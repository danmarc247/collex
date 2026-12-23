## Why

Since Build 138 every sector is 1.5 times its Build 136 side and is filled by floor area up to the 600 spawn cap, so every sector holds exactly 600 enemies (bead `Collex-4ie`). Three things broke: totals no longer rise with progress, density per area falls with depth (Stacks floor 12 has 1.04 per 100 floor cells against 2.24 on floor 1), and the first pack of the first sector has 13 members and kills a new character in five seconds, which fails the end-to-end check "hunt, kill, loot and paint". The owner asked for "incrementally more enemies in maps" and, on 19 Dec 2026, chose option C: sectors grow with progress, so totals and density can both rise under the cap.

## What Changes

- Sector side follows progress: Tenement Row 170 cells (1.25 times Build 136), Foundry Vaults 180, Stacks 186 on floor 0 and 196 from floor 1 on, where its spawn target reaches the cap.
- Spawn totals come from floor area times a density per theme that is never below Build 136; totals rise from the first sector to the cap and then stay there.
- Density per 100 floor cells never falls with depth.
- The area top-up follows the same route-pressure bands as normal placement, so the opening quarter of a sector has no enlarged packs.
- `tests/unit/level/placement.test.ts` checks the curve again instead of "any count up to 600".
- Settles `bigger-sectors` task 5.2 and replaces the fixed ranges in `enemy-placement` "Density curve by depth step".

## Capabilities

### New Capabilities
- `sector-growth`: sector size, spawn totals and density as a function of progress.

### Modified Capabilities
- none in `openspec/specs/`; `bigger-sectors` and `enemy-placement` are open changes and their text is brought in line in this change.

## Impact

`src/sim/level/tuning.ts`, `placementTuning.ts`, `placement.ts`, `generate.ts`; unit tests under `tests/unit/level/`; level goldens and snapshots change for every seed (generator version bump). Smaller early sectors lower draw calls and step time there. Feel change: needs the owner's sign-off.
