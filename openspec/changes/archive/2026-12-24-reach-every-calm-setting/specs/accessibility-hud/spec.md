## ADDED Requirements

### Requirement: System contrast preference
A first start SHALL use the high-contrast skin when the system asks for more contrast or forces its colours. A skin the player chose SHALL stay. With forced colours, meters, marks and icons SHALL keep their own colours.

#### Scenario: More contrast asked for
- **WHEN** the game starts without saved settings and the system asks for more contrast
- **THEN** the high-contrast skin is on

#### Scenario: Meters under forced colours
- **WHEN** the system forces its colours
- **THEN** the fill of the health bar keeps its colour

### Requirement: Map lettering floor
Letters and marks drawn on the radar and the big map SHALL be at least 12 px high at every text size.

#### Scenario: Smallest text size on the maps
- **WHEN** the radar and the big map are drawn at the smallest text size
- **THEN** no font below 12 px is used
