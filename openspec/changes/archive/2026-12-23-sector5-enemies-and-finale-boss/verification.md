# Verification Traceability: sector5-enemies-and-finale-boss


The [Arbiter warning captures](../../../../docs/engineering/combat-warnings.md)
show the eight full-length lanes on `780f8148`. The sidestep test checks the
original warning against every projectile endpoint.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Synaptic weaver teleport strike and tether | `tests/unit/sim/sector5Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). It blinks closer, warns its tether and builds anomaly stacks without direct damage. |
| Astrolabe arbiter kinetic shielding and orbital barrage | `tests/unit/sim/sector5Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The shield deflects all damage until it breaks. Eight bolts follow a warning. |
| Void fracture hound pounce and temporal distortion | `tests/unit/sim/sector5Behaviours.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). A warned pounce leaves a field that slows for 60 steps. |
| Phase 1 wet room containment breach and resonance shockwaves | `tests/unit/sim/finaleRuntime.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Below 75% health the rings run out, are drawn and can be dodged. |
| Phase 2 folded room and sweeping lasers | `tests/unit/sim/finaleRuntime.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). Below 40% health the drawn beam sweeps, and its hit area matches the drawing at both ends. |
| Phase 3 terminal core exposure and final overload | `tests/unit/sim/finaleRuntime.test.ts` | Collex-2kl4 | PASS 2026-12-23 on the live game step (Collex-2kl4). The core stays open at 0 health, nobody attacks during the window, and the defeat follows. |
| Granting Tier 5/6 Paradox rewards on boss defeat | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7tlk | PASS 2026-12-22 at 69d48966 — Owner approved first-defeat payout 2026-12-22. Five items and currency arrived on step 300. Friction gated tier 6 and critical damage. Reload, equipment refresh, full bag and repeat victory passed. |
| Triggering final ending transition sequence | `tests/e2e/campaign-final-fight.spec.ts`, `tests/e2e/campaign-end.spec.ts` | Collex-2kl4 | PASS 2026-12-23 at 206f6350 in the 105-test Playwright run. The closing dialogue plays, the ending is saved and a reload stands in Outpost V. |
| Every bolt of a barrage has a lane | `tests/unit/fx/sectors/sector5Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — eight marked lanes for the whole warning, and every bolt flies along one |

Full verification (2026-12-23, f1d76ab7): type check, lint, architecture, unit, browser, build, OpenSpec and trace checks passed. Playwright passed 105 of 105 on a clean copy. Rewards: `docs/engineering/media/decisions/finale-rewards-1280-after.png`.
