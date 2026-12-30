## MODIFIED Requirements

### Requirement: Placement
Each floor of `subdeck_media` and `cyanotype_vault` SHALL hold one point of interest, a locked store or a rigged offer, at least four steps away from the shortest path from entrance to exit, at most 25 m of walking away from it. It SHALL be placed deterministically per seed and SHALL never block the way. No other Zone SHALL hold one, except the side room of a scaled replay. Its enemies SHALL come from the floor's planned number, not on top of it.

#### Scenario: Off the path
- **WHEN** the floors of both Zones are generated on 100 seeds
- **THEN** each holds exactly 1 point, not on the shortest path and at most 25 m away from it, and the enemy count is the same as without it

#### Scenario: Trial Zones only
- **WHEN** all other Zones are generated on 100 seeds
- **THEN** none holds a point of interest; only entering the last floor of a scaled replay may add its side room

#### Scenario: Optional
- **WHEN** a floor is finished without touching its points of interest
- **THEN** the exit opens as usual
