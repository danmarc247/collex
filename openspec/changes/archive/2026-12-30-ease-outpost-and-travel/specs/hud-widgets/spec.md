## ADDED Requirements

### Requirement: Focused NPC interactions
Long passages SHALL break between lines at a reading budget of 180 characters, retaining a longer individual line intact. The panel SHALL show at most three replies at once and retain original choice IDs. Multi-section vendors SHALL show only one service at a time. Stock previews SHALL offer up to three items before expansion.

#### Scenario: Focused replies
- **WHEN** a player turns to more replies
- **THEN** shortcuts select visible answers by their original IDs

#### Scenario: Dense dialogue
- **WHEN** successive lines exceed the reading budget
- **THEN** they appear on separate pages

#### Scenario: Vendor services
- **WHEN** another vendor section opens
- **THEN** the previous section collapses
