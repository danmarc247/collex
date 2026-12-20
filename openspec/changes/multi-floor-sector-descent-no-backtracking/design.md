# Design: Multi-Floor Sector Zone Descent & No-Backtracking Architecture

## Architecture & Systems
- **Simulation System (`src/sim/systems/sectorFloorDescent.ts`):**
  - Manages multi-floor sector state in the ECS world.
  - Enforces deterministic progression from floor `1` to `N` (`totalFloors` between 3 and 5).
  - Tracks `remainingHostiles` per floor. When `remainingHostiles === 0`, opens the One-Way Forward Descent Gate (`descentGateOpen = true`).
  - Implements permanent floor sealing behind Unit K-04 (`sealedFloors` bitset or list).
  - Scales pack density, elite/hazard presence, and loot drop quality deterministically from the zone seed and floor index, respecting the `>= 10 m` entry safe buffer, `<= 2` perimeter scout cap, and `rareSpawnPolicy`.
  - On the final floor (`currentFloor === totalFloors`), emptying the floor triggers the 120-step Local Sector Boss Summon Telegraph (`sector-clearance-boss-summoning`), followed by boss defeat unlocking the Sector Extraction Gate and updating `sectorProgress.ts`.
- **Engine & Renderer (`src/engine/` & `src/game/`):**
  - Triggers `orbitalGlitchVariants` transition and records `floor_descent_transition` in `vfxRegistry.ts` when stepping through a Forward Descent Gate.
  - HUD integration displaying current floor progress (`FLOOR 2/4`, `DESCENT GATE OPEN — NO BACKTRACK`, `FINAL FLOOR 4/4 — BOSS DECK`), clearance gauge, and straggler pings.
- **Relevant Skills (`.agents/skills/`):**
  - `game-systems`: ECS traits, deterministic simulation loop.
  - `ui-input-accessibility`: HUD and status integration.
  - `threejs-webgpu-tsl`: VFX and orbital glitch variants.

## Compliance
- Pure simulation logic in `src/sim` imports neither Three.js nor the DOM.
- Deterministic per seed with zero `Math.random()` or `Date.now()`.
