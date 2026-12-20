# Tasks: Sector 01 Capstone Boss Encounter (`sector1-boss-encounter`)

- [x] 1.1 Implement pure simulation state machine for boss choreography and phases (`src/sim/ai/bossChoreography.ts`)
  - Test: Unit test verifying phase transitions at 65% and 30% HP thresholds and stagger gauge mechanics.
- [x] 1.2 Update enemy and combat systems for boss gate lock-in, hazard zones, and reward payout (`src/sim/systems/enemies.ts`)
  - Test: Unit test verifying gate lock-in upon threshold crossing and guaranteed Tier 3+ gear drop upon defeat.
- [x] 1.3 Create WebGPU/TSL boss model and procedural telegraph visual effects (`src/game/view/actors/bossModels.ts`, `src/game/view/fx/bossTelegraphs.ts`)
  - Test: Browser integration test verifying WebGPU shader compilation and visual telegraph rendering.
- [x] 1.4 Build boss HUD component with name banner, HP bar, and phase indicators (`src/game/hud/bossHud.ts`)
  - Test: Browser integration test verifying HUD visibility and dynamic health updates.
- [x] 1.5 Run verification suite and review screenshots (`npm run verify`)
