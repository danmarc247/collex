## MODIFIED Requirements

### Requirement: Energy
Energy (shown as Stamina) SHALL start at 100 plus the caffeine stat, regenerate at 16 per second (0.267 per step) except while rolling, grant 10 per kill, and pay 20 per dodge. A dodge that evades an enemy strike in its first 6 steps SHALL give back 15 percent of the maximum once, see `tactical-combat`. A dodge SHALL be refused when energy is below 20.

#### Scenario: Dodge costs 20
- **WHEN** a dodge fires at energy 100
- **THEN** energy is 80 after that step

#### Scenario: Refusal below cost
- **WHEN** the dodge action fires at energy 19.9
- **THEN** the state does not become dodge and energy is unchanged apart from regeneration

#### Scenario: Kills refill
- **WHEN** an enemy dies while energy is 50
- **THEN** energy rises by 10 in that step

#### Scenario: No regeneration while rolling
- **WHEN** a dodge runs for 15 steps and evades no strike
- **THEN** energy rises by 0 during those steps and by 0.267 per step afterwards

#### Scenario: Caffeine raises the cap
- **WHEN** a chest with caffeine 10 is equipped
- **THEN** the energy maximum is 110

#### Reference: Energy

| Situation | Energy result |
|---|---|
| Full 100, one dodge | 80, back to 100 after 75 regeneration steps (90 steps from the dodge start, because the 15 roll steps give none) |
| 15 energy, dodge pressed | refused, state unchanged |
| Chest with +10 caffeine | maximum 110 |
