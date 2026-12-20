# Design: P0 — Evidence Baseline & Traceability Hygiene

## Gap & Error Categories

```ts
export type TraceIssueCategory =
  | 'missing_verification_file'
  | 'missing_scenario_row'
  | 'missing_test_file'
  | 'malformed_evidence'
  | 'failed_or_skipped_evidence'
  | 'manual_verification_pending'
  | 'unmatched_scenario';
```

## Baseline Diffing
- `engineering/evidence/trace-baseline.json` stores `{ schema_version, recorded_at, categories: Record<TraceIssueCategory, number>, entries: string[] }` (sorted deterministic keys).
- Running `node scripts/spec-trace-check.ts --all --baseline` emits structured JSON including `inheritedCount`, `newRegressions`, and `resolvedSinceBaseline`, exiting non-zero ONLY if `newRegressions.length > 0` or hard errors exist.
- Manual verification rows (`manual` target with dated approval or explicit `manual_required` state) are categorized separately from malformed/missing automated evidence.
