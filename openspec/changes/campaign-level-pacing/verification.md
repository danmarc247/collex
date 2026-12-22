# Verification for campaign-level-pacing

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Stand-in at level 1 | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — standin level 1 elite false awards 26 XP at matching player level |
| Elite and boss | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — enforcer level 3 elite true awards 105 XP at matching player level · understudy level 3 elite true awards 336 XP at matching player level |
| Deeper enemies pay more | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — standin level 1 elite false awards 26 XP at matching player level · standin level 8 elite false awards 82 XP at matching player level · standin level 14 elite false awards 130 XP at matching player level |
| Small shares add up | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Zone 1 full clear | `tests/unit/sim/campaignPacing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Campaign in order | `tests/unit/sim/campaignPacing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Push to the cap | `tests/unit/sim/campaignPacing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Push to the cap |
| Shares by rank | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Shares by rank · Shares by rank: the boss counts 8 on the last floor |
| Summons pay nothing | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| First pass keeps the Zone level | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Repeat runs follow the player | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Floor started again | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| New run after the boss | `tests/unit/sim/campaignXp.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Same material with fewer enemies | `tests/unit/sim/zoneLoot.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Items and material follow their own factor, stims none | `tests/unit/sim/zoneLoot.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Items and material follow their own factor, stims none (elite: false) · Items and material follow their own factor, stims none (elite: true) |
| Bosses and summons | `tests/unit/sim/zoneLoot.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Bosses, summons and other scenes keep their loot |
