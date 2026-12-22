## ADDED Requirements

### Requirement: Click a hub operator
The player SHALL be able to identify a talkable character by a speech-bubble cursor and left-click their model to use the corresponding station.

#### Scenario: Talk at the station
- **WHEN** a player hovers and clicks a staffed character in reach
- **THEN** a speech bubble indicates the action and the existing station interaction opens once

#### Scenario: Approach an operator
- **WHEN** the player clicks a distant roaming operator
- **THEN** the hero walks to that operator's station and interacts on arrival

#### Scenario: Ambient crew
- **WHEN** the pointer is over a non-interactive crew member or leaves the hub
- **THEN** no talk cursor or character interaction is offered
