## ADDED Requirements

### Requirement: Campaign chase around long walls
An awake mobile campaign enemy outside the local 60-step navigation field SHALL continue seeking the player using a shared longer route. This SHALL NOT wake unrelated packs or remove the range limit on ordinary navigation.

#### Scenario: An active pack loses the short route
- **WHEN** more than five enemies remain and a pursuing enemy has to move over 60 cells around walls
- **THEN** it can close on the player while ordinary navigation remains range limited
