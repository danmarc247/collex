## MODIFIED Requirements

### Requirement: Active skill bar mirror and Primary/Dash display
The Skill Loadout Configurator SHALL mirror the active hotbar slots `1`–`4` beside read-only Primary (`LMB`), Secondary (`RMB`) and Dash tiles that reflect the equipped weapon class and the dodge. The Dash tile and the four slots SHALL show the keys bound to `dodge` and `skill1` to `skill4`, by default `SPC` and `1`–`4`.

#### Scenario: Render active slots 1 to 4 alongside Primary and Dash slots
- **WHEN** the configurator opens while the player has an equipped weapon and active skills in slots `1`–`4`
- **THEN** the configurator displays read-only `LMB` (current weapon class name), `RMB`, and `SPC` (Dodge) tiles alongside four interactive slot buttons labeled `1`–`4` matching the live `SkillLoadoutState`

#### Scenario: Rebound skill
- **WHEN** `skill2` is bound to `KeyT` and the configurator is open
- **THEN** its second slot shows T
