## ADDED Requirements

### Requirement: Hits stay visible on white floors
On a tileset with a white floor, the hero and enemies SHALL turn deep red when struck, so that they stay darker than the floor. On all other tilesets the light of a hit SHALL stay as it is. The colour split of the picture after a hit SHALL be at most a quarter as strong on a white floor as on a dark one, so that outlines and warning rings stay readable. With *Reduce flashing* on, a hit SHALL NOT change the colours of the hero on any floor; sound, damage number and health bar still show it.

#### Scenario: Struck on white
- **WHEN** the hero or an enemy is struck in White Void
- **THEN** the struck figure stays clearly darker than the floor and turns red

#### Scenario: Struck on dark
- **WHEN** the hero is struck on a dark floor
- **THEN** the hero lights up as before

#### Scenario: Colour split on white
- **WHEN** the hero is struck in White Void
- **THEN** the colours of the picture split at most a quarter as far as on a dark floor

#### Scenario: Hero struck with reduced flashing
- **WHEN** *Reduce flashing* is on and the hero is struck, on a white or a dark floor
- **THEN** the hero does not light up or change colour
