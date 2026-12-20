# Tasks: P2 — Semantic Impact Planning

- [x] 1.1 Extend `impact-input.schema.json` and `verification-plan.schema.json` with `semantic_impact`, `evidence_impact`, and `work_impact` structures
- [x] 1.2 Add `engineering/policies/semantic_impact.rego` and unit tests in `engineering/policies/verification_test.rego` for formula, persistence, and incomplete-graph rules (depends: 1.1)
- [x] 1.3 Extend `scripts/impact-plan.ts` with `--symbol`, `--proposed-value`, `--explain`, causal path traversal, and expected unaffected invariant computation (depends: 1.1, 1.2)
- [x] 1.4 Add unit tests in `tests/unit/workflow/semanticImpactPlan.test.ts` validating the `RATING.stillSteps` explanation and OPA plan output (depends: 1.3)
