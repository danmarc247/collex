# signature-tradeoffs Specification

## Purpose

Define four relics that change how a build plays, each with a price that the comparison names before the relic is equipped.

## Requirements

### Requirement: Build-defining signature relics
Collex SHALL show both the gained interaction and the displaced effect before committing.

#### Scenario: Comparing a conversion against a calibrated weapon
- **WHEN** comparing a conversion against a calibrated weapon
- **THEN** the game shall show both the gained interaction and the displaced effect before committing

### Requirement: Signature effects
The game SHALL apply the four named effects according to their equipped trigger and show any displaced effect.

#### Scenario: Signature effects in play
- **WHEN** a Second Blast Badge detonation triggers
- **THEN** one half-strength echo occurs 42 ticks later and no echo follows it

### Requirement: Limits of the signature effects
A returning shot, an ailment from a decoy and a repeated detonation SHALL be secondary: none SHALL start a relic, an arc or an ailment combo, and none SHALL repeat itself. Returning Shot Visor SHALL turn each shot once. Contagious Decoy Coat SHALL keep one decoy at a time, and an enemy SHALL catch each ailment from a decoy at most once. Second Blast Badge SHALL respect the limits for bosses. Undertow Hammer SHALL not move elites, bosses or turrets.

#### Scenario: One return
- **WHEN** a shot of a character with Returning Shot Visor reaches a wall
- **THEN** it flies back once, ends at the player and sets off no other relic

#### Scenario: Sick decoy
- **WHEN** a poisoned player with Contagious Decoy Coat dodges and an enemy stands at the decoy
- **THEN** the enemy is poisoned for the time the player had left, the player stays poisoned, and no combo goes off

#### Scenario: Nothing to carry
- **WHEN** a player without an ailment dodges with Contagious Decoy Coat
- **THEN** no decoy appears

#### Scenario: Third strike
- **WHEN** a player with Undertow Hammer strikes three times
- **THEN** only the third strike pulls normal enemies within 5 m, and each strike costs 6 energy

#### Scenario: Out of energy
- **WHEN** a player with Undertow Hammer strikes with less than 6 energy
- **THEN** the strike lands, costs nothing and does not count toward the pull

#### Scenario: Leaving a Zone
- **WHEN** the player leaves a Zone with a repeat, a decoy, a returning shot or counted strikes pending
- **THEN** none of them acts or exists in the next level or in a save

### Requirement: Price of the signature effects
Each of the four relics SHALL cost something that the comparison names before equipping. Contagious Decoy Coat and Second Blast Badge SHALL hold exactly two affixes in place of the three or four of their tier. No relic of the four SHALL beat the same item without the effect at calibration 5 in damage dealt, damage taken and energy at once.

#### Scenario: No universal upgrade
- **WHEN** each relic fights 60 seconds per seed against its calibrated peer
- **THEN** it deals between 75 % and 112 % of the damage of the peer and is not clearly better in all three measures

#### Scenario: Two affixes
- **WHEN** Contagious Decoy Coat or Second Blast Badge drops
- **THEN** it holds exactly two affixes, and an affix pair of its tier is kept

### Requirement: Cues of the signature effects
Each of the four effects SHALL have a floor mark with a shape of its own and a sound of its own. The marks SHALL stand still and throw no sparks with reduced motion or reduced flashing. A decoy SHALL show each ailment it carries by a sign with its own shape.

#### Scenario: Marks without colour
- **WHEN** the marks of the relics are drawn with reduced motion
- **THEN** each has its own arrangement of rings, and none uses sparks

#### Scenario: Signs of the decoy
- **WHEN** a decoy carries burn, poison, shock and cold
- **THEN** four signs with four shapes stand above it
