# Design: Sector I Hub Triad, `corroded_noir` Field Encounters & Shift Cycle 01 Intro

- **Skills:** `ink-story`, `game-systems`, `ui-input-accessibility`, `test-strategy`, `verify-game`.
- **Rules:** Follow [`AGENTS.md`](../../../../AGENTS.md), [`DESIGN.md`](../../../../DESIGN.md), and [`MOOD.md`](../../../../MOOD.md). `src/sim/` imports neither `three` nor the DOM; all simulation runs in fixed `1/60 s` deterministic steps seeded by `pure-rand`.

## Module Map

- **`src/sim/npc/fieldEncounters.ts`** *(Priority 1)*: Pure-sim state for `corroded_noir` wall intercom call-boxes (`idle` → `ringing` → `answered`) and the non-hostile Sump-Pump Mechanic (`guarded` → `weapon_lowered_wait` → `trusted_trade` → `completed`), using `yuka` facing, `@yantra-core/sutra` decision rules, and `tracery-grammar` seeded static transmissions.
- **`story/globals.ink`, `story/act1.ink`, `story/vendors.ink`** *(Priority 2)*: Add `trust_solis`, `trust_kroll`, `ch01_kroll_briefing`, `ch02b_solis_calibration`, `greet_solis`, and `greet_kroll`, compiled via `npm run story:build` into `public/story/collex.json`.
- **`src/sim/npc/shiftIntro.ts`** *(Priority 3)*: Pure deterministic `Shift Cycle 01` intro progression tracker (`arrival_lift` → `kroll_briefing` → `gear_draw` → `gate_deploy` → `complete`) with immediate bypass flag for `?test=1` and returning saves.
