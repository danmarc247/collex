## Why

The owner asked for "only high quality properly animated meshes" and to go through every mesh (Collex-jha). There was no written bar, so models were judged by eye, and the clip speeds the feet depend on were guesses.

Measured on 24 Dec 2026:

- 22 model files (17 in `public/assets/enemies/`, 5 in `public/assets/weapons/`, 5.9 MB) were never loaded by the game. Only a card list in the debug view and tests named them.
- The clip speeds in the code were far off: `Running_A` carries a 1.7 m figure at 3.5 to 4.4 m/s, not 5.2; `Running_B` at 1.8 to 2.3, not 5.0; `Walking_A` at 0.6 to 0.7, not 1.75.
- The plain enemies had one stiff piece per leg on the thigh bone. When the knee bends, such a leg sinks up to 8 cm into the floor and cannot hold a foot still.

## What Changes

- One table of limits by class (`src/game/view/actors/modelBar.ts`), read by the command `scripts/asset-lint.mjs`, the tests and the debug view. 15 joints are enough (owner).
- One registry of every figure (`src/game/view/actorReview/registry.ts`).
- Gaits with measured clip speeds (`src/game/view/actors/gait.ts`), chosen by the pace of the figure.
- Plain enemies get jointed arms and legs with boots.
- New walk and run for the six bosses and a new gallop for the two hounds, whose feet slid.
- A MODELS tab in the debug view with the checks and every clip at three distances.
- The 22 unused files and the scripts, tables and tests that only served them are removed.

Not part of it: the hero (`hero-k04-rebuild`), the designs of the six bosses (`six-boss-archetypes`).

## Capabilities

### New Capabilities
- `actor-mesh-quality`: skeleton, limits, clips, pace, foot slide, review sheet, sources.

### Modified Capabilities

None.

## Impact

- Code: `src/game/view/actors/` (modelBar, gait, anim-table, animate, actorSync, enemyMesh, tuning), `src/game/view/actorReview/`, `src/game/hud/debug/actorReviewTab.ts`, `scripts/asset-lint.mjs`.
- Assets: `public/assets/bosses/*.glb` and `public/assets/characters/anim_hound.glb`, written again by the project's own scripts.
- Look: legs and arms of plain enemies, the walk of bosses and hounds, and the rhythm of every enemy's steps. No change to speeds or hits.
