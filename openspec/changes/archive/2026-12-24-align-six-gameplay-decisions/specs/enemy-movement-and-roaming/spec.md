## MODIFIED Requirements

### Requirement: Fixed Post Roaming Behavior
The system SHALL provide a `fixed_post` roaming rule where enemies guard a tactical anchor with subtle scan sweeps, pursuit while the target remains detected, and smooth return-to-post behavior upon disengage.

#### Scenario: Enemy patrols around fixed anchor
- **WHEN** an enemy with `fixed_post` behavior is unaggressed
- **THEN** it performs subtle scan sweeps around its designated tactical anchor point.

#### Scenario: Guard pursues beyond six meters
- **WHEN** a chasing enemy's distance from its anchor exceeds 6 meters
- **THEN** it keeps chasing while the target is detected.

#### Scenario: Guard returns after losing sight
- **WHEN** a pursuing guard loses its target
- **THEN** it returns smoothly to its post.
