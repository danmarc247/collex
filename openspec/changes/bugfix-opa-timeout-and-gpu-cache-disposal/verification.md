# Verification: bugfix-opa-timeout-and-gpu-cache-disposal

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| OPA evaluation times out cleanly instead of hanging Vitest | `tests/unit/workflow/impactPlan.test.ts` | pending | pending |
| Actor teardown disposes shared weapon and hub NPC caches with zero GPU leaks | `tests/browser/actors.browser.test.ts` | pending | pending |
| Health rises with retention updates current health to 120 | `tests/unit/rulebook/damage-model.test.ts` | pending | pending |
