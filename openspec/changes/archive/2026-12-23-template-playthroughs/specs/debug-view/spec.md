## ADDED Requirements

### Requirement: Template characters can finish the Zone of their level
Every template character of the Debug console SHALL be able to finish the hardest campaign Zone whose level
is not above its own, and the level 30 templates the finale, using only actions a player has.

#### Scenario: A template finishes its Zone
- **WHEN** a scripted player enters the Zone of its level with an unchanged template character
- **THEN** it clears all floors, defeats the Zone boss and leaves through the exit within three attempts

#### Scenario: Every class wins
- **WHEN** the full set is played
- **THEN** all three classes finish the Zone at each of the levels 1, 5, 10, 15, 20, 27 and 30

#### Scenario: The same run repeats
- **WHEN** the same template enters the same Zone twice with the same seed
- **THEN** both runs take the same number of steps and end the same way
