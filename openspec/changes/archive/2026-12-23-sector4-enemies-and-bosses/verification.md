# Verification Traceability: sector4-enemies-and-bosses


The [drone warning captures](../../../../docs/engineering/combat-warnings.md)
show the 36° west-facing cone on `780f8148`. The rendering and simulation tests
check the three flight paths and the 16 m range.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Drafting drone fires projectile volley at player prediction | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Three bolts per volley. The marked direction leads a player walking to either side and points straight at a still one. |
| Cryo-lock warden releases freezing pulse | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The announced pulse chills and slows inside its radius, and needs an unbroken shield. |
| Vellum phantom breaks stealth for ambush strike | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The ambush drops the cloak, hits harder and leaves the player vulnerable. |
| Monochrome auditor drains player meter | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Energy drains while the barrier refills. A second auditor adds nothing. |
| Elite enemy spawns with volatile affix | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The blast comes a fixed time after death. |
| Capstone Boss transitions to Phase 2 at HP threshold | `tests/unit/sim/sector4Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). In all three Zones each new stage gives immunity, clears hazards and calls helpers. |
| Turning beams show the floor they will pass | `tests/unit/fx/sectors/sector4Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — every point the four beams touch lies inside the marked floor, in all three zones |

Full verification (2026-12-23, f1d76ab7): type check, lint, architecture, unit, browser, build, OpenSpec and trace checks passed. Playwright passed 105 of 105 on a clean copy.
