## ADDED Requirements

### Requirement: Last hostile route on the radar
During campaign cleanup the corner radar SHALL show a short path over revealed floor toward the nearest reachable survivor by walk distance when the player has no custom waypoint. The path SHALL disappear after clearing the floor and SHALL never appear on the full map.

#### Scenario: A wall hides the nearest survivor
- **WHEN** up to five enemies are left beyond a wall
- **THEN** the radar path follows the walkable route toward the closest survivor by path cost and clears when no enemies remain

#### Scenario: Radar guidance yields to pins
- **WHEN** a player sets a waypoint during cleanup
- **THEN** the custom route replaces the enemy route and the full map never draws the hostile path
