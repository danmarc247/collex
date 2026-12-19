# Design: Hub Act 1 Stash, Loadouts, and Calibration Bench Services

## Architecture & Systems
- **Simulation (`src/sim/economy/`)**:
  - Persistent multi-tab stash locker (`stash.ts`) supporting 3 tabs x 40 slots with deterministic transfer commands (`stash_deposit`, `stash_withdraw`), `locked` flag protection, and Zod save schema integration (`src/sim/save.ts`).
  - Quick-swap loadout presets (`loadouts.ts`) supporting 3 slots for saved rig presets (equipped gear + 1-2-3-4 skill slot assignments) with graceful handling of missing items.
  - Quick-prep supply service at Outpost-04 for 1-click stim refill, ailment cleanse, and bulk-scrapming unlocked tier 1 junk with scrip calculation and undo guards.
- **HUD (`src/game/` / UI)**:
  - Accessible HTML/CSS HUD panels with `>= 12px` typography floor and `overlayMachine` keyboard/Escape/backdrop dismissal.

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step economy/stash simulation.
- `ui-input-accessibility`: Outpost Hub accessible HTML/CSS HUD panels and keyboard navigation.
