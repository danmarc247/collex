# Tasks: P4 — OPA-Driven Acceptance Reconciliation

- [x] 1.1 Create `engineering/policies/evidence.rego` and `engineering/policies/acceptance.rego` with native OPA unit tests
- [x] 1.2 Wire `scripts/evidence-reconcile.ts` to evaluate acceptance verdicts through OPA instead of hardcoded TS booleans (depends: 1.1)
- [x] 1.3 Add `npm run evidence:explain` command distinguishing invalidated vs still-valid claims and proposing targeted verification without reopening closed implementation Beads (depends: 1.2)
- [x] 1.4 Add integration tests in `tests/unit/workflow/acceptanceReconciliation.test.ts` covering OPA verdicts, manual approval gates, and idempotent dry-run/apply (depends: 1.3)
