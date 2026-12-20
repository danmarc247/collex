# Tasks: P5 — Semantic Prediction Observatory & Coordination

- [x] 1.1 Define prediction manifest and experiment report schemas under `engineering/schemas/`
- [x] 1.2 Implement `scripts/prediction-observatory.ts` with seeded comparative simulation runner (Friction 480 vs 960 pilot) and precision/recall/unexpected-change calculator (depends: 1.1)
- [x] 1.3 Add `engineering/policies/coordination.rego` and Beads domain-intent claim intersection checker (`writes`, `affects`, `preserves`) (depends: 1.1)
- [x] 1.4 Extend `scripts/observe-ci.ts` to publish semantic prediction comparison reports and support graduated rollout stages (`observe`/`compare`/`advise`/`enforce`/`optimize`) (depends: 1.2, 1.3)
- [x] 1.5 Add unit tests in `tests/unit/workflow/predictionObservatory.test.ts` and Rego tests for `coordination.rego` (depends: 1.4)
