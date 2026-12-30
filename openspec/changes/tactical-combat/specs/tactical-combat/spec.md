## ADDED Requirements

### Requirement: Starter combination
The game SHALL offer a usable poison and burn pair by level 3 even with starter gear and empty bags, without overwriting bindings.

#### Scenario: Starter combination in play
- **WHEN** any chassis reaches level 3 or loads an eligible save
- **THEN** the player can trigger Volatile Slag without a drop and sees one short prompt at most once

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

### Requirement: Precision dodge
The game SHALL telegraph dangerous elite strikes for 39–54 ticks and restore 15% of maximum energy once per dodge that evades a predicted hit in its first six ticks.

#### Scenario: Precision dodge in play
- **WHEN** two strikes cross one dodge during its precision window
- **THEN** energy is credited once up to capacity and an empty dodge grants nothing
