# Verification Traceability: sector4-enemies-and-bosses

Planned test targets (created when implementation begins — see `tasks.md` 1.1–2.3):
- Unit suite: `enemies.test.ts` (drafting drones, cryo-wardens, phantoms, auditors, affixes, boss phases, determinism)
- Browser suite: `bossEncounter.browser.test.ts` (boss visuals, telegraphs, WebGL 2 fallback rendering)

The [drone warning captures](../../../docs/engineering/combat-warnings.md)
show the 36° west-facing cone on `780f8148`. The rendering and simulation tests
check the three flight paths and the 16 m range.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Drafting drone fires projectile volley at player prediction | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — fires Drafting Drone projectile volleys toward predicted player velocity trajectory after 60 fixed steps |
| Cryo-lock warden releases freezing pulse | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — blocks frontal hits with Cryo-Lock Warden shield and applies distance-scaled cryo pulse buildup |
| Vellum phantom breaks stealth for ambush strike | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — drops Vellum Phantom stealth on ambush strike, dealing burst damage and applying vulnerability |
| Monochrome auditor drains player meter | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — drains player resource meter over 30 steps inside Monochrome Auditor field while regenerating barrier |
| Elite enemy spawns with volatile affix | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — triggers a delayed deterministic explosive burst in radius when a volatile elite reaches 0 HP |
| Capstone Boss transitions to Phase 2 at HP threshold | `tests/unit/sim/act4BleachRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — transitions Capstone Boss (Ink Colossus) to Phase 2 at 50% HP, clears hazards, and spawns drafting drones |
| Turning beams show the floor they will pass | `tests/unit/fx/sectors/sector4Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — every point the four beams touch lies inside the marked floor, in all three zones |
