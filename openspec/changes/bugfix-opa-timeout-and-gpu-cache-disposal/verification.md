# Verification: bugfix-opa-timeout-and-gpu-cache-disposal

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| OPA evaluation times out cleanly instead of hanging Vitest | `tests/unit/workflow/impactPlan.test.ts` | Collex-bprl.1 | passed 2026-12-21 |
| Actor teardown disposes shared weapon and hub NPC caches with zero GPU leaks | `tests/browser/actors.browser.test.ts` | Collex-bprl.2 | passed 2026-12-21 |
| Health rises with retention updates current health to 120 | `tests/unit/rulebook/damage-model.test.ts` | Collex-bprl.3 | passed 2026-12-21 |
