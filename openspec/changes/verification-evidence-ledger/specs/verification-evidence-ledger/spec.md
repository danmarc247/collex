# Verification Evidence Ledger

## ADDED Requirements

### Requirement: Immutable claim evidence with 5-part dependency fingerprints
The evidence ledger SHALL store immutable claim-level evidence records bound to SHA-256 digests for `implementation`, `test`, `specification`, `semanticGraph`, and `toolchain`, and derive current validity across all 7 states (`verified`, `missing`, `stale`, `failed`, `inconclusive`, `manual_required`, `superseded`).

#### Scenario: Changing a single dependency digest transitions verified evidence to stale
- **WHEN** a claim evidence record is evaluated against current repository digests after modifying its `implementation` or `specification` file
- **THEN** the historical record remains immutable while its derived state transitions from `verified` to `stale` naming the exact changed digest

### Requirement: Automated Vitest report ingestion and test-only domain observation capture
`scripts/evidence-collect.ts` SHALL adapt Vitest JSON reports and test-only simulation event observations into schema-validated evidence manifests without altering simulation determinism.

#### Scenario: Vitest JSON report produces valid claim evidence records
- **WHEN** `npm run evidence:collect` processes a Vitest JSON report containing passing and failing tests
- **THEN** schema-valid immutable evidence records are emitted with matching `result` and SHA-256 dependency digests
