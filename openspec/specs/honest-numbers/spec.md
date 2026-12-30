# honest-numbers Specification

## Purpose

Keep equipment comparisons, skill damage, prices and affix ranges consistent with the simulation.

## Requirements

### Requirement: One source for displayed values
Every damage, armour, health and speed value in the interface SHALL come from the calculation the simulation uses in combat, including calibration, sockets, chassis, passives and level. The average hit SHALL include the weapon's own pattern (combo multipliers, the share of a pellet or round, shearing) and crits by their chance. An attack that lands several hits SHALL show their number. Damage per second SHALL use the attack timing of the simulation and SHALL count every hit of an attack.

#### Scenario: Sheet equals fight
- **WHEN** a character with chassis perks, passives and a calibrated weapon hits a target without defence 200 times without crits
- **THEN** the sheet value lies within 2 % of the mean hit

#### Scenario: Several hits per attack
- **WHEN** a shotgun is equipped
- **THEN** the sheet shows the average pellet and the number of pellets, and the damage per second counts all of them

#### Scenario: Ailments left out
- **WHEN** the sheet, an item comparison or a skill shows damage
- **THEN** the number is that of a target without ailments, the sheet and the skill say so, and the comparison lists an ailment that the weapon gains or loses without counting it

#### Scenario: Chassis change
- **WHEN** the chassis is changed at the bench
- **THEN** the sheet shows the new values in the next HUD update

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

### Requirement: Skill damage
A skill tooltip SHALL show average damage per hit, damage per second at its cooldown, energy cost and cooldown with the current equipment, and SHALL name effects that the figure leaves out.

#### Scenario: Weapon swap
- **WHEN** a stronger weapon is equipped
- **THEN** the shown skill damage rises to the value the simulation would deal

### Requirement: Prices before the click
Each bench and vendor action SHALL show its price in every currency involved before it is used. An action the player cannot pay SHALL be disabled and SHALL say what is missing.

#### Scenario: Not enough Tape
- **WHEN** calibration costs 12 Tape and the player has 9
- **THEN** the button shows 12, is disabled and says that 3 are missing

### Requirement: Reasons for closed offers
A vendor without stock SHALL say why, and from which character level it sells. An action that a rarity limit refuses SHALL be disabled and SHALL name the level. The levels SHALL come from the simulation.

#### Scenario: Vendor below its level
- **WHEN** a character below the unlock level of Rare opens the gem vendor
- **THEN** the panel says that Rare modules are sold from that level

#### Scenario: Reforge above the rarity limit
- **WHEN** the reforge would give a rarity that the character has not unlocked
- **THEN** the button is disabled and the row names the rarity and the level

### Requirement: Affix ranges
The item details SHALL show for each affix the lowest and highest possible value at the item's level and tier.

#### Scenario: Range contains the value
- **WHEN** 1,000 seeded items are shown
- **THEN** every affix value lies inside its shown range
