# Verification for enemy-tactics-live

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Boss surge below 45 % health | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Elite rallies its pack after waking | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 at 80c6db36 — Elite rallies its pack after waking, and the rally window closes after 60 steps |
| Rally window closes after 60 steps | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 at 80c6db36 — Elite rallies its pack after waking, and the rally window closes after 60 steps |
| Pack members join a rallying elite | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Wounded heretic retreats | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Drone kites when the player closes in | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Melee strike inside attack range | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Runner flanks with pack support | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Lone runner advances | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Intent is held between evaluations | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| At most one evaluation per 8 steps | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Sleeping enemies are not evaluated | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Retreating heretic gains distance | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Kiting drone backs away | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Flanking runner swings to its side | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Rallying elite holds position | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Pack member closes on the rally point | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Boss surges faster | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Strike timing is unchanged | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Same seed, same tactics | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Step budget with a full sector awake | `tests/unit/sim/tactics.test.ts` | Collex-tbf | PASS 2026-12-23 at f6e12660 with a mean of 1.664 ms. Earlier runs used 600 enemies, 60 warmup and 300 timed steps. Mean 3.87 ms with one campaign running, 4.70 ms under heavier concurrent load. |

Run `TACTICS_BUDGET=1 npm test -- unit/sim/tactics.test --silent=false` to include the timing assertion.

## Rendered evidence · 23 December 2026

[Two active packs](../../../../docs/engineering/media/decisions/tactics.png) share the seed 7 replay's twelve starting positions. The capture holds the player still for 60 steps and checks that multiple intents are active. It illustrates the encounter only. The 600-enemy timing above runs separately without rendering. Reproduce the capture with `VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- sceneReview -t 'active packs'`.

## Integrated verification on 23 December 2026

The verification stages ran across two builds. At `a3b8f76e`, all 104
Playwright checks passed. The recap keyboard check was unreliable in
the Chromium suite and was corrected in `d6022bb0`. At `e56e7603`,
5,133 unit and 917 Chromium tests passed. Five unit and six browser
checks were skipped and one unit case remains marked todo. Type checking,
lint, architecture checks, production build and all 187 strict OpenSpec
validations passed. Trace checks reported no new regressions.

At `f6e12660`, all 22 tactics checks passed with `TACTICS_BUDGET=1`.
The 600-enemy sample averaged 1.664 ms over 300 steps. This measures
simulation on this host. Concurrent load affected earlier results.
