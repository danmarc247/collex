# Verification: `dependency-aware-engineering`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pure prose documentation changes require zero game tests | `engineering/policies/verification_test.rego` | Collex-not.6 | opa test 26/26 pass + impactPlan.test.ts 9/9 pass |
| Markdown consumed by specs or skills triggers engineering checks | `engineering/policies/verification_test.rego` | Collex-not.6 | opa test 26/26 pass + impactPlan.test.ts 9/9 pass |
| Policy, sim, HUD, renderer, story, asset, lockfile & compiler changes select proportional checks | `engineering/policies/verification_test.rego` | Collex-not.6 | opa test 26/26 pass + impactPlan.test.ts 9/9 pass |
| Unknown dependency or stale analysis falls back safely | `engineering/policies/verification_test.rego` | Collex-not.6 | opa test 26/26 pass + impactPlan.test.ts 9/9 pass |
| Unregistered check identifier is rejected by controlled registry | `tests/unit/workflow/impactPlan.test.ts` | Collex-not.7 | vitest 9/9 pass |
| Experiment report separates confirmed dependencies from hypotheses | `docs/engineering/domain-dependency-experiment.md` | Collex-not.8 | Verified against src/sim/ + src/game/ |
