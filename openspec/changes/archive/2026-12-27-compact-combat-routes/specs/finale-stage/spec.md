## MODIFIED Requirements

### Requirement: Stage layout
The zone SHALL be a hand-built level of 38 by 38 cells. It SHALL hold: the command chair with Anselm Tern at the centre (0 m, 0 m), the player's start 12 m south of it, 12 operative stations on a ring of 9 m radius at every 30 degrees starting at 0 degrees, a flooded floor, and at the start a gate that stays shut until the Pale Sovereign is down. When it opens it SHALL move near the player. The minimap SHALL be hidden, the health bar SHALL read RETENTION INDEX and the stamina bar STIM / ADRENALINE BUFFER.

#### Scenario: Ring positions
- **WHEN** the level is built
- **THEN** operative station k (0 to 11) stands at 9 m x (sin 30k degrees, cos 30k degrees) from the chair, within 0.6 m (the hex cell)

#### Scenario: HUD relabel
- **WHEN** the scene is entered
- **THEN** the minimap is hidden and the two bars carry their new labels

#### Scenario: No exit
- **WHEN** the player stands on the exit cell before the ending
- **THEN** no travel starts, also when all operatives are down
