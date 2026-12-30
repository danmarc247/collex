## MODIFIED Requirements

### Requirement: Named enemies wear their own kit
Every named enemy of Sectors I to V SHALL be drawn with its own kit in every zone of its sector. Where the simulation names the enemy, that name SHALL decide the kit.

#### Scenario: Each named enemy shows its kit
- **WHEN** a named enemy of Sectors I to V is on screen in any zone of its sector
- **THEN** only the kit of that enemy is drawn for it

#### Scenario: Sector II archetype decides
- **WHEN** the simulation names a large Proxy Frame `slag_brute`
- **THEN** the kit `slag_brute` is drawn

### Requirement: Kits belong to their zone
The kits of a zone SHALL be loaded before the zone is shown, and removed when it is left. Outposts and the finale SHALL load no kit.

#### Scenario: Kits come and go with the zone
- **WHEN** the player goes from Sector I through an outpost to a zone of Sector IV and on to the next outpost
- **THEN** kits are fetched for the zones of Sector I and Sector IV only, and none remains in either outpost

#### Scenario: Kit file missing
- **WHEN** a kit file does not load
- **THEN** the error is reported, and the enemy is drawn with the plain chassis
