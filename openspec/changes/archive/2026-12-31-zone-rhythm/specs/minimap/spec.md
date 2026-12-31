## MODIFIED Requirements

### Requirement: Small maps are fully revealed
Hubs and reference maps SHALL start remembered. Zones of any size SHALL reveal rooms on entry and retain explored ground until the level changes.

#### Scenario: Hub
- **WHEN** the hub loads on a 40 x 40 map
- **THEN** all floor and wall hexes are drawn before the first frame of play

#### Scenario: Large level
- **WHEN** a 120 x 120 zone loads
- **THEN** exploration starts empty and the cache resolution is 8 px per metre (5 when either dimension exceeds 120 cells)
