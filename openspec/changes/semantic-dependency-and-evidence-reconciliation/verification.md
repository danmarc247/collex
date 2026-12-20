# Verification: semantic-dependency-and-evidence-reconciliation

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| ECS trait producer-to-consumer edge detected without direct import | `tests/unit/workflow/semanticDeps.test.ts` | Collex-4aol.2 | passed 2026-12-20 |
| Ink story knot definition linked to TypeScript runtime consumer | `tests/unit/workflow/semanticDeps.test.ts` | Collex-4aol.2 | passed 2026-12-20 |
| Event channel and asset key edges extracted deterministically | `tests/unit/workflow/semanticDeps.test.ts` | Collex-4aol.2 | passed 2026-12-20 |
| Sim producer with HUD or view semantic consumer escalates to browser and visual checks | `engineering/policies/verification_test.rego` | Collex-4aol.4 | passed 2026-12-20 |
| Prose or data file with semantic consumer is never classified as verified_no_impact | `engineering/policies/verification_test.rego` | Collex-4aol.4 | passed 2026-12-20 |
| Valid and invalid evidence records are distinguished by schema validation | `tests/unit/workflow/evidenceReconcile.test.ts` | Collex-4aol.5 | passed 2026-12-20 |
| Upstream semantic or direct file change invalidates previously passing evidence | `tests/unit/workflow/evidenceReconcile.test.ts` | Collex-4aol.5 | passed 2026-12-20 |
| Unrelated file changes leave evidence fresh | `tests/unit/workflow/evidenceReconcile.test.ts` | Collex-4aol.5 | passed 2026-12-20 |
| Stale or failed evidence unticks previously checked deliverables | `tests/unit/workflow/evidenceReconcile.test.ts` | Collex-4aol.5 | passed 2026-12-20 |
| Closed Beads plus fresh passing evidence ticks deliverables idempotently | `tests/unit/workflow/evidenceReconcile.test.ts` | Collex-4aol.5 | passed 2026-12-20 |
