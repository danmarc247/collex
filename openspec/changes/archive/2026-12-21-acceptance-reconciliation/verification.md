# Verification: acceptance-reconciliation

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| Missing human approval blocks autonomous acceptance even when automated tests pass | `engineering/policies/acceptance_test.rego`, `tests/unit/workflow/acceptanceReconciliation.test.ts` | Collex-ll36.1 | passed 2026-12-20 |
| Explain report distinguishes invalidated vs still-valid claims and preserves implementation Beads | `tests/unit/workflow/acceptanceReconciliation.test.ts` | Collex-ll36.3 | passed 2026-12-20 |
