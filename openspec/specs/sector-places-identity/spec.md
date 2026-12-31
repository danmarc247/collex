# sector-places-identity Specification

## Purpose

Give each outpost, zone and the Wet Room a recognizable landmark and soundscape. Keep sector models, intercoms and boss cues available in play.

## Requirements

### Requirement: Own landmark for every later place
Outposts II to V, every zone of Sectors II to V and the last map SHALL each have a landmark model that no other place uses, with its own mural, one material, one texture of at most 1024 px and at most 3000 triangles.

#### Scenario: Landmark within budget
- **WHEN** a landmark built by `forge-sector-landmarks` is checked against the prop budget
- **THEN** it passes, and it stands on the ground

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

### Requirement: Own sounds for the zone bosses of Sector I
The Rorschach Auditor, the DECK-05 Sovereign and the Prussian Architect SHALL each have their own telegraph, attack, phase and death sound.

#### Scenario: Twelve different sounds
- **WHEN** the four actions of the three bosses are looked up
- **THEN** twelve different registered sounds are found

### Requirement: Intercoms in Sector I
Every zone of Sector I SHALL have a wall intercom knot, as the later zones do, and its zone bosses SHALL share one. The lines SHALL NOT hint that the city is not real.

#### Scenario: First entry of a Sector I zone
- **WHEN** Unit K-04 enters `corroded_noir` for the first time
- **THEN** one line of `intercom_sector1_noir` is spoken, and none on later visits

### Requirement: Nothing named is missing
A test SHALL fail when an asset file named in the source is not on disk, or when a place, enemy or boss of Sectors I to V lacks its landmark, model, sound, ambience, greeting or intercom. Known gaps SHALL be listed by name in the test.

#### Scenario: Missing file
- **WHEN** the source names an asset file that is not on disk, other than the owner's music
- **THEN** the test fails and names the file and the source that asks for it
