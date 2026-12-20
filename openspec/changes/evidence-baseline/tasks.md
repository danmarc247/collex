# Tasks: P0 — Evidence Baseline

- [ ] 1.1 Audit `npx openspec validate --all` and repair any structurally invalid OpenSpec change specs
- [ ] 1.2 Add `TraceIssueCategory` taxonomy and stable `scenario-id` parsing to `scripts/spec-trace-check.ts` (depends: 1.1)
- [ ] 1.3 Add `engineering/evidence/trace-baseline.json` schema/generation and `--baseline` / `--update-baseline` regression gating to `scripts/spec-trace-check.ts` (depends: 1.2)
- [ ] 1.4 Add unit tests in `tests/unit/workflow/specTraceBaseline.test.ts` covering categorization, stable IDs, and baseline regression gating (depends: 1.3)
