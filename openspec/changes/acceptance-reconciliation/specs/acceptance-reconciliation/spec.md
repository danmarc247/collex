# Acceptance Reconciliation

## ADDED Requirements

### Requirement: OPA Rego v1 governs deliverable acceptance verdicts
`engineering/policies/evidence.rego` and `engineering/policies/acceptance.rego` SHALL evaluate linked Beads, derived evidence validity, unresolved dependencies, and required human approvals to produce deterministic per-deliverable acceptance verdicts.

#### Scenario: Missing human approval blocks autonomous acceptance even when automated tests pass
- **WHEN** a deliverable has closed Beads and passing automated tests but includes a `manual_required` claim without a valid owner approval
- **THEN** OPA `acceptance.rego` returns verdict `manual_required` and prevents checking off the deliverable in `tasks.md`

### Requirement: Stale evidence preserves closed implementation history and proposes targeted verification
When upstream changes invalidate previously verified evidence, reconciliation SHALL reopen OpenSpec acceptance (`[x]` → `[ ]`) while preserving closed implementation Beads and emitting a targeted verification proposal.

#### Scenario: Explain report distinguishes invalidated vs still-valid claims and preserves implementation Beads
- **WHEN** `npm run evidence:explain` runs after `RATING.stillSteps` changes from 480 to 960
- **THEN** the report lists `rating.stillness.threshold` as invalidated, `rating.friction.maximum` as still valid, retains closed implementation Beads, and proposes targeted verification
