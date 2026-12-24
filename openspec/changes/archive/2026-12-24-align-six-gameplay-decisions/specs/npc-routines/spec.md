## MODIFIED Requirements

### Requirement: Step budget
All NPC systems (3 operators, up to 4 bystanders) SHALL cost at most 0.3 ms per simulation step and allocate nothing per step.

#### Scenario: Benchmark
- **WHEN** 3600 steps of a full hub run
- **THEN** the median NPC time per step is under 0.3 ms
