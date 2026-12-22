## ADDED Requirements

### Requirement: Readable finale rewards

The finale SHALL keep the closing conversation clear of reward text and allow each visible reward to be identified and selected independently.

#### Scenario: Closing conversation has priority
- **WHEN** the Pale Sovereign falls and the closing conversation is open
- **THEN** loot labels, rarity banners and the boss victory banner remain hidden until dismissal

#### Scenario: Several rewards drop together
- **WHEN** the conversation closes with combat text enabled and three legendary items at the same location
- **THEN** each item has a separate selectable label and the visible rarity and victory banners overlap neither one another nor the labels
