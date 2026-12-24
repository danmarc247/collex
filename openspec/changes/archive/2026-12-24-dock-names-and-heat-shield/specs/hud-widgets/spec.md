## MODIFIED Requirements

### Requirement: Health and energy bars
The top line of the dock SHALL show health and energy as bars with "current/max" beside them and a progressbar role. Current health SHALL be rounded up, current energy down. The dock SHALL NOT write the names of the bars, except in the finale; pointing at a bar and its accessible name SHALL give the name, which follows the decay state.

#### Scenario: Half health
- **WHEN** hp is 37.2 of 80
- **THEN** the text is "38/80" and aria-valuenow is 47

#### Scenario: Decayed label
- **WHEN** the interface decay changes the label set
- **THEN** the names of the bars change while the values stay
