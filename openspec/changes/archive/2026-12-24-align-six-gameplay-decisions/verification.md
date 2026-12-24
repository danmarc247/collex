# Gameplay decisions

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hitting an enemy with an electric attack increases its shock buildup gauge by the weapon's elemental power value | `tests/unit/sim/ailmentCombos.test.ts` | Collex-zfck.2 | PASS 2026-12-24. Full power across all elements and delayed decay. |
| When no elemental damage is received for a specified delay, the buildup gauge decays at a fixed rate per simulation step | `tests/unit/sim/ailmentCombos.test.ts` | Collex-zfck.2 | PASS 2026-12-24. Full power across all elements and delayed decay. |
| Enemy patrols around fixed anchor | `tests/unit/sim/enemyRoaming.test.ts` | Collex-zfck.2 | PASS 2026-12-24. The guard follows beyond nine meters and returns on lost detection. |
| Guard pursues beyond six meters | `tests/unit/sim/enemyRoaming.test.ts` | Collex-zfck.2 | PASS 2026-12-24. The guard follows beyond nine meters and returns on lost detection. |
| Guard returns after losing sight | `tests/unit/sim/enemyRoaming.test.ts` | Collex-zfck.2 | PASS 2026-12-24. The guard follows beyond nine meters and returns on lost detection. |
| Operator speaks nearby | `tests/unit/sim/npcPerception.test.ts`, `tests/browser/outpostGuide.browser.test.ts`, `tests/unit/sim/hubNpcs.test.ts`, `tests/unit/sim/post-finale-npc-mode.test.ts` | Collex-zfck.1 | PASS 2026-12-24. Distance and expiry in simulation. Chromium checks the moving label and panel suppression. |
| Hub has its operators | `tests/unit/sim/npcPerception.test.ts` | Collex-zfck.1 | PASS 2026-12-24. Seeded hub actors, empty field and clean hub reload. |
| Same seed, same hash | `tests/unit/sim/npcPerception.test.ts` | Collex-zfck.1 | PASS 2026-12-24. Seeded hub actors, empty field and clean hub reload. |
| Corroded Noir | `tests/unit/story/act1Triad.test.ts`, `tests/unit/sim/npcPerception.test.ts` | Collex-zfck.1 | PASS 2026-12-24. Seeded hub actors, empty field and clean hub reload. |
| Benchmark | `tests/unit/sim/npcRoutines.test.ts` | Collex-zfck.1 | PASS 2026-12-24. The 3,600-step test checks the median cost for seven actors. |
| One phase system per fight | `tests/unit/fx/sectors/bossShock.test.ts`, `tests/unit/sim/galleryBosses.test.ts`, `tests/unit/sim/sector3Behaviours.test.ts`, `tests/unit/sim/sector4Behaviours.test.ts`, `tests/unit/sim/finaleRuntime.test.ts` | Collex-zfck.2 | PASS 2026-12-24. A single wave at a sector transition. Health rescaling and crossing the two default thresholds do not add waves or immunity. |

Quality scales match `src/engine/quality.ts` and `tests/unit/engine/quality.test.ts`.
Use Debug → REVIEW → operators-at-work to see the nameplate near the supply post.
