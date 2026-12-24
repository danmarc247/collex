## ADDED Requirements

### Requirement: Game speed
The setting *Game speed* SHALL run the simulation at 50 to 100 percent of its speed, 100 by default. Steps SHALL keep their length. Saving SHALL go by real time.

#### Scenario: Half speed
- **WHEN** *Game speed* is 50 percent and one second passes
- **THEN** the simulation advances by half a second

#### Scenario: Speed out of range
- **WHEN** stored settings hold a game speed of 0.1 or 4
- **THEN** 0.5 or 1 is used

### Requirement: Pause behind panels
With *Pause while a panel or map is open*, off by default, the simulation SHALL stand still while a panel, a map or the settings are open. A command given in the panel SHALL still take effect. Talks and the Collapse SHALL go on.

#### Scenario: Panel holds the game
- **WHEN** the setting is on and the inventory is open
- **THEN** no step runs until a command is given, and that command runs one step

#### Scenario: Talk does not hold the game
- **WHEN** the setting is on and a conversation is open
- **THEN** the simulation goes on

### Requirement: Attack without holding
With *Attack stays on*, off by default, one press of the attack button or key SHALL start attacking and the next SHALL stop it. A click on an enemy SHALL go on until nobody is in reach, the player walks by keys or clicks elsewhere. Opening a menu SHALL end it.

#### Scenario: Attack stays on after one press
- **WHEN** the attack button is pressed once and let go
- **THEN** the hero attacks until it is pressed again

#### Scenario: Click on an enemy goes on
- **WHEN** an enemy is clicked once and the button is let go
- **THEN** the hero attacks that enemy until it is dead and nobody else is in reach

### Requirement: Aim assist
With *Aim assist*, off by default, attacks and skills SHALL aim at the living enemy closest to the aimed direction, within 30 degrees and up to 2 m past the reach of the weapon. An enemy under the cursor SHALL come first. Walking SHALL NOT change.

#### Scenario: Attack turns to the enemy
- **WHEN** aim assist is on and the hero attacks 20 degrees beside an enemy in reach
- **THEN** the attack aims at the enemy

#### Scenario: Nobody near the direction
- **WHEN** the only enemy stands behind the hero
- **THEN** the aim stays where the player points
