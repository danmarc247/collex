## MODIFIED Requirements

### Requirement: Own ambience for every later place
The same 17 places SHALL each have two ambience layers that no other place plays, and a bed that says how much of the shared layers stays. Layers that react to the run SHALL NOT be reduced by a place. Ambience SHALL NOT be music.

#### Scenario: Signature layers always sound
- **WHEN** the listener stands in any room type of a later place
- **THEN** both layers of that place are among the running layers, and at most the allowed number of layers run

#### Scenario: No rain in the White Void
- **WHEN** the level is `white_void`
- **THEN** every rain layer has gain 0

#### Scenario: Sector I unchanged
- **WHEN** the level is a zone of Sector I whose air is rain
- **THEN** the mix equals the mix without a place
