# tactical-combat Specification

## Purpose

Make single moments of a fight matter: an early pair of skills that work together, finishers that follow from ailments, readable reactions and a reward for a well-timed dodge.

## Requirements

### Requirement: Starter combination
The game SHALL offer a usable poison and burn pair by level 3 even with starter gear and empty bags, without overwriting bindings.

#### Scenario: Starter combination in play
- **WHEN** any chassis reaches level 3 or loads an eligible save
- **THEN** the player can trigger Volatile Slag without a drop and sees one short prompt at most once

#### Scenario: Prompt for the first combination
- **WHEN** the first fight at level 3, 4 or 5 begins with the pair new to the character
- **THEN** one line names both skills in order with the keys they lie on, plus the pad chords while a pad is connected, and it goes after Volatile Slag, after 20 seconds, with its button or with the pause menu

#### Scenario: No free key
- **WHEN** one or both skills lie on no key because gear or an old save took every key
- **THEN** the prompt names them and the key of the skill panel, no binding changes, and the prompt stays while the player puts the pair on keys

#### Scenario: Only while the pair is new
- **WHEN** a character at level 6 or above loads without having seen the prompt
- **THEN** the pair goes onto its free keys once and no prompt ever shows

#### Scenario: No prompt for a player who chose
- **WHEN** a skill of the pair lies on no key and the player has put another skill on a key or taken one of the pair off
- **THEN** no prompt shows, a running one ends, and it does not come back

### Requirement: Impact and execution
The game SHALL keep Shatter on heavy cryo impact and allow a melee finisher against shock to arc once to a nearby foe.

#### Scenario: Impact and execution in play
- **WHEN** a shocked pack receives a finisher
- **THEN** the arc hits one other eligible target and cannot trigger another arc

### Requirement: Reaction and contrast
The game SHALL give lesser enemies a 9–15 tick hit reaction followed by 60 ticks of stagger immunity, distinct damage-type sounds and enemy-only striped crimson danger zones.

#### Scenario: Reaction and contrast in play
- **WHEN** overlapping player effects hit a pack repeatedly during an elite windup
- **THEN** danger outlines remain readable with sound off and repeated hits cannot stun-lock the pack

#### Scenario: Damage type by ear
- **WHEN** a physical, a burning, a poisonous, a shocking and a cold hit or tick land on an enemy
- **THEN** each plays a sound of its own, a critical one pitched up, and a crowd plays at most two of an element per frame

#### Scenario: Player effects are not danger
- **WHEN** the player strikes, dodges, casts or kills an elite, with or without reduced effects
- **THEN** no ring or mark of these effects is striped or crimson

### Requirement: Precision dodge
The game SHALL telegraph dangerous elite strikes for 39–54 ticks and restore 15% of maximum energy once per dodge that evades a predicted hit in its first six ticks. The canister of an elite keeps its 64 ticks, because its marker lies under the player. Floor hazards, barrels and death blasts SHALL restore nothing.

#### Scenario: Precision dodge in play
- **WHEN** two strikes cross one dodge during its precision window
- **THEN** energy is credited once up to capacity and an empty dodge grants nothing

#### Scenario: One threat, two dodges
- **WHEN** the same strike or shot is evaded by a second dodge
- **THEN** it restores nothing again

#### Scenario: Refund shown
- **WHEN** a dodge restores energy
- **THEN** a cyan ring, a sound and the restored amount show it at once, and with reduced motion the ring stands still
