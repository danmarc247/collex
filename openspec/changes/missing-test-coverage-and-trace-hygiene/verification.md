# Verification: missing-test-coverage-and-trace-hygiene

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| Newly added core unit tests pass deterministically | `tests/unit/sim/projectiles.test.ts`, `tests/unit/sim/debugSandbox.test.ts`, `tests/unit/audio/musicPlayer.test.ts`, `tests/unit/level/hubs45.test.ts` | Collex-t55t.1, Collex-t55t.2 | passed 2026-12-21 |
| Baseline trace check exits 0 with zero new regressions | `tests/unit/workflow/specTraceBaseline.test.ts` | Collex-t55t.3 | passed 2026-12-21 |
