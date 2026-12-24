# level-up-moment Specification

## Purpose

What the player sees and hears on reaching a new level, and how the new points can be found later.

## Requirements

### Requirement: Level-up event
Each time the character gains one or more levels from one grant of XP the simulation SHALL emit exactly one event with the old level, the new level and the ids of everything unlocked in between.

#### Scenario: One level
- **WHEN** a level 2 character gains enough XP for level 3
- **THEN** one event names levels 2 and 3 and the passive unlocked at 3

#### Scenario: Two levels at once
- **WHEN** one grant raises the level from 4 to 6
- **THEN** one event names 4 and 6 and lists the unlocks of 5 and 6

#### Scenario: At the cap
- **WHEN** a level 30 character gains XP
- **THEN** no event is emitted

### Requirement: Feedback without interruption
A level-up SHALL answer within 2 frames with an effect at the character, a sound and a HUD line with the new level. It SHALL not pause the simulation, take input or cover the area around the character, and SHALL end within 2.5 s. With reduced motion or *Reduce flashing* on, the effect SHALL be a fade.

#### Scenario: In a fight
- **WHEN** a level-up happens while enemies attack
- **THEN** movement and attacks keep working in every step and the HUD line shows the new level

#### Scenario: Two in a row
- **WHEN** a second level-up follows within 2.5 s
- **THEN** the line shows the newest level and no second panel opens

### Requirement: Unlocks stay visible
New unlocks SHALL be marked in the HUD until the player opens the character sheet, where each SHALL be shown with its name and effect.

#### Scenario: Read later
- **WHEN** a passive unlocks in a fight and the player opens the sheet a minute later
- **THEN** the passive is marked as new, and the mark is gone after closing the sheet
