# Proposal: P0 — Evidence Baseline & Traceability Hygiene

## Why

`scripts/spec-trace-check.ts` currently reports traceability errors and missing `verification.md` gaps as flat lists, and cannot distinguish inherited historical backlog gaps from newly introduced regressions. Scenarios are matched by fragile prose titles rather than stable identifiers that survive renaming or archival.

## What Changes

1. **Deterministic Gap & Error Taxonomy:** Extend `scripts/spec-trace-check.ts` to classify every traceability issue into explicit categories (`missing_verification_file`, `missing_scenario_row`, `missing_test_file`, `malformed_evidence`, `failed_or_skipped_evidence`, `manual_verification_pending`, `unmatched_scenario`).
2. **Stable Scenario Identifiers:** Support optional stable IDs (e.g., `<!-- scenario-id: rating.stillness.threshold -->` or `[id: ...]` prefix) in spec scenarios and `verification.md` so renames and archival do not break traceability links.
3. **Machine-Readable Baseline Snapshot:** Add `engineering/evidence/trace-baseline.json` + `--baseline` / `--update-baseline` flags to `scripts/spec-trace-check.ts` so CI and local checks always emit valid JSON even on failure and fail only on **new** regressions above baseline (without manufacturing fake passing evidence for inherited gaps).
4. **Invalid Spec Repair Audit:** Audit and repair any structurally invalid OpenSpec changes so `npx openspec validate --all` is green as the P0 exit baseline.

## Dependencies

Builds on `dependency-aware-engineering` and `semantic-dependency-and-evidence-reconciliation`. Prerequisite for P1–P5.
