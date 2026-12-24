# Verification: Sector 01 Polish Shared Simulation Contracts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Reset on return and respawn | `tests/unit/sim/playerStateReset.test.ts` | Collex-k1fe.7 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Process skill and inventory actions | `tests/unit/sim/skills.test.ts`, `tests/unit/sim/hubStorage.test.ts` | Collex-k1fe | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Emit simulation events | `tests/unit/sim/act1LiveStep.test.ts`, `tests/unit/sim/skills.test.ts`, `tests/unit/sim/stepSkillsPassives.test.ts` | Collex-k1fe.9 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Fixed step execution order | `tests/unit/sim/determinism.test.ts` | Collex-k1fe | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Load legacy save data | `tests/unit/sim/levelPersistence.test.ts`, `tests/unit/sim/hubStorage.test.ts` | Collex-k1fe | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Simulation purity | `tests/unit/sim-purity.test.ts` | Collex-k1fe | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Save and apply loadouts | `tests/unit/sim/hubStorage.test.ts` | Collex-vj0o | Vitest passed 2026-12-24, working tree on 6a32afdd. Step commands restore the saved gear and skill slots after clearing the slots and reloading. |
