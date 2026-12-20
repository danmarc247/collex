# Tasks: Semantic Dependency Tracking & Evidence Reconciliation

## 1. Schemas & Semantic Dependency Extractor
- [x] 1.1 Add `semantic_dependency_paths` to `engineering/schemas/impact-input.schema.json` and create `engineering/schemas/evidence-record.schema.json`
- [x] 1.2 Implement `scripts/semantic-deps.ts` extracting `ecs_trait`, `event_channel`, `ink_symbol`, `asset_key`, and `hud_contract` edges with CLI (`npm run semantic:deps`) (depends: 1.1)

## 2. Impact Plan & OPA Policy Integration
- [x] 2.1 Wire `scripts/semantic-deps.ts` into `scripts/impact-plan.ts` so `impact_input.semantic_dependency_paths` is populated automatically (depends: 1.2)
- [x] 2.2 Extend `engineering/policies/dependencies.rego`, `engineering/policies/verification.rego`, and `engineering/policies/verification_test.rego` to escalate checks on semantic consumers and block false `verified_no_impact` (depends: 1.1)

## 3. Evidence Ledger & Reconciliation Engine
- [x] 3.1 Implement `scripts/evidence-reconcile.ts` (`validateEvidenceRecord`, `evaluateEvidenceFreshness`, `reconcileChangeEvidence`, and CLI `npm run evidence:reconcile`) with static + semantic staleness detection and `--dry-run` / `--apply` modes (depends: 1.1, 1.2)
- [x] 3.2 Add unit & integration tests (`tests/unit/workflow/semanticDeps.test.ts` and `tests/unit/workflow/evidenceReconcile.test.ts`) covering all 7 OpenSpec scenarios (depends: 1.2, 2.1, 2.2, 3.1)

## 4. Verification & Traceability
- [x] 4.1 Run `npm run policy:test`, `npm run typecheck`, `npm run lint`, `npm run architecture:check`, workflow unit tests, `openspec validate`, and `npm run spec:trace`, and record fresh verification evidence (depends: 3.2)
