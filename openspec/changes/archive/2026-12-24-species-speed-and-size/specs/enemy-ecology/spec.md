## ADDED Requirements

### Requirement: Speed and size of a species
Every ordinary and elite enemy a floor is built with SHALL move at the speed of its kind or archetype times the speed multiplier of its species, and SHALL be drawn at the scale of its species relative to the player's 1.7 m. Floor guards and Zone bosses SHALL keep the body and the speed of their own tuning. An ordinary enemy that becomes an elite SHALL keep the factor of its species.

#### Scenario: Body and speed on a floor
- **WHEN** the tenement is entered with seeds 7 and 11
- **THEN** every enemy except a guard has the body radius of its kind times the size factor of its species, and the speed of its kind times the speed multiplier

#### Scenario: Drawn at the scale of the registry
- **WHEN** a Mite is drawn, becomes an elite and dies
- **THEN** its figure has scale 0.42 relative to the player, then 1.52 times that, and the corpse keeps the last size

#### Scenario: Guards and bosses
- **WHEN** the body of any boss species is read
- **THEN** its size and speed factors are 1

### Requirement: Body and reach fit the visible size
The radius of an enemy's body and, for melee attacks, its reach, start distance and floor mark SHALL change by the same factor as its figure. Shots and throws SHALL keep their range.

#### Scenario: Reach fits the body
- **WHEN** a Mite and a Juggernaut attack
- **THEN** the floor mark is as long as the reach of the kind times the size factor, a player inside it is hit and a player just past its end is not

#### Scenario: Shots keep their range
- **WHEN** the numbers of a Polyp are read
- **THEN** its reach and start distance are those of a drone

#### Scenario: No body needs the wide route
- **WHEN** the radius of every ordinary and elite species is worked out, as an elite
- **THEN** it is above 0.1 m and below 1 m
