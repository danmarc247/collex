# Semantic Impact Planning

## ADDED Requirements

### Requirement: Symbol-level causal path and invariant impact explanation
`scripts/impact-plan.ts` SHALL support `--symbol <name> --explain` to output direct impact, indirect impact, multi-hop causal paths, and explicitly predicted unaffected invariants.

#### Scenario: RATING.stillSteps explanation separates direct, indirect, and unaffected behaviour
- **WHEN** `npm run impact -- --symbol RATING.stillSteps --proposed-value 960 --explain` runs
- **THEN** the output lists `player.stillness` and `rating.friction` under direct impact, `combat.elite-promotion` and `economy.tier6-weight` under indirect impact, a causal path from `RATING.stillSteps` to `economy.tier6-weight`, and `economy.tier6-minimum-level` / `rating.friction.maximum` under expected unaffected behaviour

### Requirement: Dedicated OPA semantic impact policy
`engineering/policies/semantic_impact.rego` SHALL evaluate semantic impact rules including quantitative verification for probability-formula changes, save-compatibility checks for `persists`/`restores` edges, and conservative broadening when semantic coverage is incomplete.

#### Scenario: Persistent state or probability formula changes trigger targeted OPA requirements
- **WHEN** OPA evaluates a plan touching a `persists` edge or an `influences` probability formula
- **THEN** `semantic_impact.rego` adds the corresponding verification requirement and human-review/explanation reason
