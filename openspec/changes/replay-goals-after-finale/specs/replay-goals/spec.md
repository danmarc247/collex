## ADDED Requirements

### Requirement: Unlock
Threat, conditions and rematches SHALL be available once free roam is unlocked, which every ending does (`finale-stage`, *Save state after the ending*), and SHALL not be shown before. They SHALL NOT depend on the final boss being beaten.

#### Scenario: Before the finale
- **WHEN** a level 30 character has not reached any ending
- **THEN** the gate shows no threat, condition or rematch

#### Scenario: After the finale
- **WHEN** the ending is `renewal`, or a character continues after a refusal without beating the Pale Sovereign
- **THEN** all three appear at the gate of every outpost

### Requirement: Threat
A replayed Zone SHALL be started at threat 1, 2 or 3. Enemy health SHALL be 1, 1.6 and 2.5 times, enemy damage 1, 1.25 and 1.5 times the level 30 value, and the chance for tier 5 and 6 items 1, 1.5 and 2.25 times. Threat 2 SHALL unlock by clearing any Zone at threat 1, threat 3 by clearing any Zone at threat 2. The limits of `combat-fairness` SHALL apply at every threat.

#### Scenario: Threat 3
- **WHEN** a Zone starts at threat 3
- **THEN** an enforcer has 2.5 times the health and 1.5 times the damage of threat 1

#### Scenario: Locked
- **WHEN** no Zone was cleared at threat 1
- **THEN** threat 2 cannot be chosen

### Requirement: Zone conditions
The player SHALL be able to add up to 3 of at least 8 conditions. Each SHALL name its drawback and its reward in numbers before the start, and each SHALL change how the Zone is played, not only health or damage. Contradicting conditions SHALL exclude each other.

#### Scenario: Shown before the start
- **WHEN** three conditions are chosen
- **THEN** the summary lists each drawback and the summed reward

#### Scenario: Applied
- **WHEN** a condition that stops stims from dropping is active
- **THEN** no stim drops in that Zone and the promised reward is applied

### Requirement: Records
For each Zone and boss the save SHALL keep the best time in simulation steps, the highest threat cleared and the fewest deaths. A new record SHALL be shown at the exit.

#### Scenario: Faster run
- **WHEN** a Zone is cleared 600 steps faster than the record
- **THEN** the record is replaced and shown

### Requirement: Boss rematch
Each beaten zone boss SHALL be available at the outpost as a fight in its arena without the floors before it. A death SHALL allow a new attempt at once and without penalty. A rematch SHALL drop boss loot only.

#### Scenario: Try again
- **WHEN** the player dies in a rematch and chooses to try again
- **THEN** the fight restarts with full health within 5 s and nothing was lost

#### Scenario: No farming of trash
- **WHEN** a rematch is won
- **THEN** only the boss drop table was rolled

### Requirement: Several builds can win
Threat 3 of every Zone SHALL be clearable by the headless player with each of the three chassis and level 30 tier 4 equipment.

#### Scenario: Three chassis
- **WHEN** the headless player clears the first Zone of each Sector at threat 3 with each chassis
- **THEN** at least 2 of 3 seeds are won per chassis
