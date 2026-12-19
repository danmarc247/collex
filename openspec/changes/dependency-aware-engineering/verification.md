# Verification: `dependency-aware-engineering`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pure prose documentation changes require zero game tests | `engineering/policies/verification_test.rego` | Collex-not.6 | 2026-12-19 OPA 26/26 and planner 13/13 passed |
| Markdown consumed by specs or skills triggers engineering checks | `engineering/policies/verification_test.rego` | Collex-not.6 | 2026-12-19 OPA 26/26 and planner 13/13 passed |
| Policy, simulation, HUD, renderer, story, asset, lockfile, and compiler changes select proportional checks | `engineering/policies/verification_test.rego` | Collex-not.6 | 2026-12-19 OPA 26/26 and planner 13/13 passed |
| Unknown dependency or stale/incomplete analysis falls back safely | `engineering/policies/verification_test.rego` | Collex-not.6 | 2026-12-19 OPA 26/26 and planner 13/13 passed |
| Unregistered check identifier is rejected | `tests/unit/workflow/impactPlan.test.ts` | Collex-not.7 | 2026-12-19 Planner 13/13 passed |
| Experiment report separates confirmed dependencies from hypotheses | `docs/engineering/domain-dependency-experiment.md` | Collex-not.8 | 2026-12-19 Manual review passed for separation of code observations and hypotheses in section 3 |
