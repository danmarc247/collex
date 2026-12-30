## MODIFIED Requirements

### Requirement: Hits stay visible on white floors
On a white floor, struck figures SHALL turn to dark ink, so that they stay darker than the floor. Elsewhere they SHALL light up in cold pale ash, light and dark parts swapped. The colour split of the picture after a hit SHALL be at most a quarter as strong on a white floor as on a dark one. With *Reduce flashing* on, a hit SHALL NOT change the colours of the hero on any floor; sound, damage number and health bar still show it.

#### Scenario: Struck on white
- **WHEN** the hero or an enemy is struck in White Void
- **THEN** the struck figure stays clearly darker than the floor and shows no warm colour

#### Scenario: Struck on dark
- **WHEN** the hero or an enemy is struck on a dark floor, also under an amber lamp
- **THEN** the struck figure lights up and its colour is cold

#### Scenario: Colour split on white
- **WHEN** the hero is struck in White Void
- **THEN** the colours of the picture split at most a quarter as far as on a dark floor

#### Scenario: Hero struck with reduced flashing
- **WHEN** *Reduce flashing* is on and the hero is struck, on a white or a dark floor
- **THEN** the hero does not light up or change colour

## ADDED Requirements

### Requirement: A hit shows cold and short
The change of colour of a struck figure SHALL fade within 0.12 seconds from its first picture on and SHALL keep shading and outline of the body. It SHALL NOT turn any figure beige, tan, pink or red.

#### Scenario: Never like skin
- **WHEN** a figure is struck, on any floor and under any lamp
- **THEN** its colour does not lean to the warm side
