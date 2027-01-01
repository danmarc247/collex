## ADDED Requirements

### Requirement: Compact working outposts
Each outpost SHALL offer a walk of at most 32 metres from arrival to the gate and its own working wall detail. Reduced motion SHALL hold the mechanism still.

#### Scenario: Return to combat
- **WHEN** a player arrives at any outpost
- **THEN** a floor path to the gate is at most 32 metres long

#### Scenario: Machinery at rest
- **WHEN** reduced motion is enabled in each outpost
- **THEN** its distinct machine remains visible and stationary without adding collision or an interaction
