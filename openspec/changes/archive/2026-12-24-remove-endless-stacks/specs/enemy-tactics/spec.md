## MODIFIED Requirements

### Requirement: Deterministic and within budget
The tactics stage SHALL be deterministic per seed and input list and SHALL keep one simulation step under 4 ms with every enemy of a stacks sector awake. It SHALL reuse its scratch buffers, steering vectors and rule context between steps.

#### Scenario: Same seed, same tactics
- **WHEN** two sims with seed 7 on the reference arena spawn the same mixed pack of 12 enemies and run the same 300 steps
- **THEN** every enemy has the same intent, position and velocity in both

#### Scenario: Step budget with a full sector awake
- **WHEN** every enemy of the Stacks floor is awake and the built game code runs 900 steps after 300 steps of warm-up
- **THEN** the mean step time is under 4 ms
