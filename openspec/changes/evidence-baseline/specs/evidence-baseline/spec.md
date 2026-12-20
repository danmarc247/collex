# Evidence Baseline

## ADDED Requirements

### Requirement: Categorized machine-readable traceability reports
`scripts/spec-trace-check.ts` SHALL classify every traceability error and gap into a deterministic `TraceIssueCategory` and emit valid JSON even when validation exits non-zero.

#### Scenario: Traceability gaps are categorized deterministically
- **WHEN** `scripts/spec-trace-check.ts` inspects OpenSpec changes with missing files, malformed evidence, failed evidence, and manual-pending rows
- **THEN** each finding is assigned an exact `TraceIssueCategory` and the summary includes per-category counts

### Requirement: Inherited baseline separation and regression gating
The traceability checker SHALL support a versioned baseline file (`engineering/evidence/trace-baseline.json`) that separates inherited gaps from newly introduced regressions.

#### Scenario: New regression fails while inherited baseline gaps remain tracked
- **WHEN** `spec-trace-check.ts --baseline` runs against a change containing only inherited baseline entries versus one with a newly added broken scenario
- **THEN** inherited-only runs report `newRegressions: []` and exit 0, whereas newly introduced gaps appear in `newRegressions` and exit non-zero

### Requirement: Stable scenario identifiers survive prose renames
OpenSpec scenarios and `verification.md` rows SHALL support stable scenario IDs so renaming a scenario heading does not break traceability.

#### Scenario: Renamed scenario heading matches via stable scenario ID
- **WHEN** a scenario heading text changes while retaining its stable `scenario-id`
- **THEN** `checkVerificationTrace` matches the scenario to its `verification.md` row without reporting a missing or unmatched scenario
