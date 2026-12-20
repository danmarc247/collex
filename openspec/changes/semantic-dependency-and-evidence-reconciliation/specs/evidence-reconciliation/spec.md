# Evidence Reconciliation

## ADDED Requirements

### Requirement: Schema-validated structured evidence records
The repository SHALL define a JSON Schema (`engineering/schemas/evidence-record.schema.json`) for per-change verification evidence containing `schema_version`, `change`, `git_head`, `recorded_at`, `covered_files`, `checks`, and `scenarios`.

#### Scenario: Valid and invalid evidence records are distinguished by schema validation
- **WHEN** an evidence record is validated against `engineering/schemas/evidence-record.schema.json`
- **THEN** complete records with valid statuses (`passed`, `failed`, `skipped`, `pending`) pass validation and malformed records missing `git_head` or `checks` are rejected

### Requirement: Static and semantic staleness invalidation
The evidence reconciliation engine (`scripts/evidence-reconcile.ts`) SHALL evaluate whether a recorded evidence artifact is still fresh against the current Git state and dependency graph, invalidating evidence whenever an upstream file has changed since `evidence.git_head`.

#### Scenario: Upstream semantic or direct file change invalidates previously passing evidence
- **WHEN** an `EvidenceRecord` recorded at `git_head` had all checks passing, and a file in `covered_files`, a `verification_target`, or a semantic producer of those files has changed since `git_head`
- **THEN** `evaluateEvidenceFreshness` marks the evidence `stale: true` with explicit `stale_reasons` and sets `integrationVerified: false` and `acceptanceVerified: false`

#### Scenario: Unrelated file changes leave evidence fresh
- **WHEN** files modified since `evidence.git_head` have no direct or semantic dependency path to `covered_files` or `verification_target`
- **THEN** `evaluateEvidenceFreshness` marks the evidence `stale: false` and preserves passing verification status

### Requirement: Deterministic dry-run and apply reconciliation against OpenSpec tasks
`scripts/evidence-reconcile.ts` SHALL reconcile structured evidence + Beads task state against `openspec/changes/<change>/tasks.md` checkboxes with read-only `--dry-run` preview by default and idempotent `--apply` updates.

#### Scenario: Stale or failed evidence unticks previously checked deliverables
- **WHEN** a deliverable in `tasks.md` is currently `[x]` but its reconciled evidence is stale or has a failed check
- **THEN** `reconcileChangeEvidence` plans an `untick` transition (`[x]` → `[ ]`) in `--dry-run` without modifying disk, and writes `[ ]` when `--apply` is passed

#### Scenario: Closed Beads plus fresh passing evidence ticks deliverables idempotently
- **WHEN** all Beads linked to a deliverable are `closed` and the change has fresh passing check and scenario evidence
- **THEN** `reconcileChangeEvidence` marks the deliverable `[x]` on `--apply`, and running reconciliation a second time produces zero changes (`changed: false`)
