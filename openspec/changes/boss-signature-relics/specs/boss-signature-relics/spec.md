## ADDED Requirements

### Requirement: Known source
Each zone boss SHALL own exactly two signature relics, and no other source SHALL drop them. A kill SHALL drop one with a chance of 20 %, plus 10 percentage points for each earlier kill of that boss without one; a drop SHALL reset the bonus. The character-level rarity limit SHALL apply to its tier, not to whether it drops.

#### Scenario: Chance rises
- **WHEN** a boss was killed 3 times without a signature relic
- **THEN** the chance of the fourth kill is 50 %

#### Scenario: Never more than nine
- **WHEN** a boss is killed again and again on any seed
- **THEN** a signature relic drops by the ninth kill

#### Scenario: Only this boss
- **WHEN** 10,000 seeded drops from other sources are rolled
- **THEN** none is a signature relic

### Requirement: Behaviour, not only numbers
Each signature relic SHALL change what an attack, skill or dodge does in a way the simulation can show without comparing damage. Its text SHALL describe exactly that change.

#### Scenario: Every relic acts
- **WHEN** each signature relic is equipped and its trigger performed
- **THEN** an event or state appears that does not appear without the relic

#### Scenario: No empty promise
- **WHEN** the list of effect ids is compared with the ids combat and skills read
- **THEN** every id on an item has a reader

### Requirement: Overview of drops
The world overview SHALL show the two signature relics of each boss the player has beaten, whether each was found and the current chance.

#### Scenario: After the first kill
- **WHEN** a boss was beaten once without a signature relic
- **THEN** both relics are listed as not found and the chance shows 30 %
