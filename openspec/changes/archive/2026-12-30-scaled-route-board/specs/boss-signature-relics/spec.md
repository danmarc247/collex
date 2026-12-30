## MODIFIED Requirements

### Requirement: Known source
Each zone boss of Sector I SHALL own exactly two signature relics, and no other source SHALL drop them. A kill SHALL drop one with a chance of 20 %, plus 10 percentage points for each earlier kill of that boss without one; a drop SHALL reset the bonus. Signature relics SHALL be tier 4 with the level of the boss, so none SHALL drop below character level 12. Earlier kills SHALL still raise the chance. Recursion SHALL turn a chance p into 2p / (1 + p).

#### Scenario: Chance rises
- **WHEN** a boss was killed 3 times without a signature relic
- **THEN** the chance of the fourth kill is 50 %

#### Scenario: Never more than nine
- **WHEN** a character of level 12 or higher kills a boss again and again on any seed
- **THEN** a signature relic drops by the ninth kill

#### Scenario: Below level 12
- **WHEN** a level 7 character beats a boss 10 times
- **THEN** no signature relic drops, and the first kill at level 12 drops one

#### Scenario: Only this boss
- **WHEN** 10,000 seeded drops from other sources are rolled
- **THEN** none is a signature relic

#### Scenario: Recursion contract
- **WHEN** a boss is killed for the first time under the Recursion contract by a level 27 character
- **THEN** the chance is one third instead of 20 %, the level limit stays, and the kill is recorded as usual
