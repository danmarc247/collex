# Design: P4 — OPA-Driven Acceptance Reconciliation

## Policy Modules
- `engineering/policies/evidence.rego`: Evaluates 7-state evidence records and computes `invalidated_claims`, `valid_claims`, and `missing_approvals`.
- `engineering/policies/acceptance.rego`: Produces per-deliverable verdicts (`verified`, `stale`, `failed`, `missing_evidence`, `manual_required`) and recommended actions (`keep_closed_and_spawn_verification` vs `reopen_acceptance`).
- `scripts/evidence-reconcile.ts` delegates verdict evaluation to OPA and renders both JSON and human-readable `evidence:explain` reports.
