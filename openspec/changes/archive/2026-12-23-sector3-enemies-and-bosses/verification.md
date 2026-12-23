# Verification Traceability: sector3-enemies-and-bosses


| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Refractive Sentinel deflects front-facing attacks | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). A frontal bolt does no damage and a bolt from behind does. |
| Prism Caster splits incoming energy bolt | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). A bolt becomes three weaker projectiles, then the caster needs its cooldown. |
| Optic Stalker breaks stealth on ambush strike | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The ambush drops the cloak, hits harder and leaves the player vulnerable. |
| Monolith Warden deploys barrier field | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Below half health the barrier blocks cells, which later reopen. |
| Elite enemy spawns with Prism-Shielded affix | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Each elite has one affix. The pulse gives immunity and returns status buildup. |
| Zone Boss executes refraction phase transition | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Checked in all three Zones. |
| Capstone Boss telegraphs and fires split laser | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Three converging beams follow a 90-step warning. |
| Determinism check across identical seed runs | `tests/unit/sim/sector3Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Two runs with seed 42 match after 1,000 steps. |
| A wall is seen where it blocks | `tests/unit/fx/sectors/sector3Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — one column stands on every floor cell the barrier closes, and all are gone when the way is free |
| A cloaked enemy stays fair | `tests/unit/actors/cloak.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — fully visible in the 30 steps before every hit |

Full verification (2026-12-23, f1d76ab7): type check, lint, architecture, unit, browser, build, OpenSpec and trace checks passed. Playwright passed 105 of 105 on a clean copy.
