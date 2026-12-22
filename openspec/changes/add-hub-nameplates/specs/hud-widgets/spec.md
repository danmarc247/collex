## ADDED Requirements

### Requirement: Hub place nameplates
The playing HUD SHALL display click-through names for on-screen hub stations. Gameplay settings SHALL persist the visibility mode independently of enemy labels.

#### Scenario: Always by default
- **WHEN** a player with new or legacy settings enters a hub
- **THEN** all visible stations have names without hovering or approaching

#### Scenario: On hover or nearby
- **WHEN** the player selects the contextual mode
- **THEN** only stations under the pointer or in interaction range show names, and the choice survives reload

#### Scenario: Leave the hub
- **WHEN** the player enters a combat zone
- **THEN** no hub nameplates remain

### Requirement: Hub characters and conversations
The HUD SHALL identify moving crew and station operators under the same visibility option and explain dialogue controls without offering conversations with ambient crew.

#### Scenario: Recognize the crew
- **WHEN** a crew member moves through Outpost-04
- **THEN** their name follows them and contextual mode reveals it on hover or proximity

#### Scenario: Start or finish a talk
- **WHEN** a player approaches an operator station and opens a conversation
- **THEN** the prompt names the operator and the dialogue explains reply selection, postponement and continuation as applicable
