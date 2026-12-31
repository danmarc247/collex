## MODIFIED Requirements

### Requirement: Status chips show only relevant states
The HUD SHALL display only current effects by full name. Unlocked idle passives, cooldowns alone and normal traction SHALL take no space.

#### Scenario: Nothing to report
- **WHEN** no ailment, passive or zone hazard is present
- **THEN** no status chip takes any space

#### Scenario: Quiet passive
- **WHEN** a passive is unlocked but idle and another passive is active
- **THEN** only the active chip appears, with its full name and an accent border
