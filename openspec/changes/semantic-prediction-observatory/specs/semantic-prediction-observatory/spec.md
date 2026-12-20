# Semantic Prediction Observatory

## ADDED Requirements

### Requirement: Empirical prediction precision and recall over seeded comparative simulations
`scripts/prediction-observatory.ts` SHALL compare pre-change `predictedAffected` / `predictedUnaffected` manifests against controlled seeded baseline-vs-candidate simulation runs and compute recall, precision, and unexpected-change metrics strictly over measured behaviours.

#### Scenario: Friction pilot comparative simulation evaluates predicted affected and unaffected concepts
- **WHEN** the observatory compares baseline (`stillSteps = 480`) against candidate (`stillSteps = 960`) over a fixed seed corpus
- **THEN** it measures Friction accumulation, elite promotions, and Tier 6 probability deltas, flags any unexpected change in `predictedUnaffected` invariants, and leaves unmeasured behaviours as `unknown`

### Requirement: Concurrent agent semantic claim intersection detection
`engineering/policies/coordination.rego` SHALL inspect active Beads domain-intent claims (`writes`, `affects`, `preserves`) and classify intersections into `strong_coordination`, `dependency_notification`, `combined_verification`, or `independent_execution`.

#### Scenario: Disjoint-file agents modifying the same invariant trigger strong coordination
- **WHEN** two active Beads claims edit separate files but both touch `rating.friction` or violate another agent's `preserves` invariant
- **THEN** `coordination.rego` reports a semantic conflict requiring `strong_coordination` or `combined_verification` while allowing unrelated claims `independent_execution`
