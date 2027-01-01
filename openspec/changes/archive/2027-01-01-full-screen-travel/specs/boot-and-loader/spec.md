## MODIFIED Requirements

### Requirement: Loader progress stages
The first script SHALL show the framed countdown from 004 to 001. The original dial SHALL then show the remaining progress before the title. Text uses randomized fictional machine operations. Character selection and later travel SHALL use this same framed full-screen design. The circle SHALL stay calm until the stored settings are read.

#### Scenario: Calm loader
- **WHEN** the stored settings hold *Reduce flashing*
- **THEN** the loader never draws a glitch

#### Scenario: Monotonic
- **WHEN** a step is named again after a later one has begun
- **THEN** the number does not go back

#### Scenario: Start state
- **WHEN** the page is opened
- **THEN** the framed countdown is there before the game script has been read
