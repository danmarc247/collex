## MODIFIED Requirements

### Requirement: Boss bar

While a boss on the floor is awake or hurt, a panel at the top centre SHALL show the name of that boss, its level, health, stagger, phase and state, at any distance and also when enemy nameplates are off. It SHALL hide when the boss is gone. The panel SHALL be the only health bar of a boss. The colour of the level SHALL show how far the boss is above or below the level of the player, as on the nameplates.

#### Scenario: Boss fight

- **WHEN** a boss has 60 percent health
- **THEN** the health bar is filled to 60 percent

#### Scenario: Name

- **WHEN** the bosses of two campaign Zones are fought
- **THEN** each panel shows the name of that Zone's boss

#### Scenario: Boss dead

- **WHEN** the boss dies
- **THEN** the panel is hidden

#### Scenario: One bar

- **WHEN** a boss is awake next to the player, with nameplates on or off
- **THEN** the panel shows it and no nameplate does

#### Scenario: Level

- **WHEN** a player of level 10 fights a boss of level 13
- **THEN** the panel shows `LV 13` in the colour of a dangerous enemy
