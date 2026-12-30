## MODIFIED Requirements

### Requirement: Item comparison
Comparing an item SHALL show the change in average hit damage, damage per second, maximum health and armour that equipping it would cause now. Conditional bonuses SHALL not count towards these values and SHALL be listed with their condition. Every drawback the item adds and every rule, pair or skill change that ends with the swap SHALL be listed by name before the item is equipped.

#### Scenario: Calibrated weapon
- **WHEN** a bag weapon is weaker than the equipped weapon at calibration 10
- **THEN** the comparison shows a loss

#### Scenario: Conditional affix
- **WHEN** the bag item differs only in a bonus that needs the player to stand still
- **THEN** the four values show no change and the bonus is listed with its condition

#### Scenario: Comparison is true
- **WHEN** an item is compared and then equipped
- **THEN** the new sheet values equal the promised ones

#### Scenario: Drawback and loss on the card
- **WHEN** a player opens an Artifact in the bag while wearing an Epic
- **THEN** the card names the Artifact's drawback and the Epic's pair and relic rule that end, without a click to unfold them
