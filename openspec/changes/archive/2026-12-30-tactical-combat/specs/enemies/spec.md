## MODIFIED Requirements

### Requirement: Shared behaviour states
Every enemy SHALL move through the states idle, chase, windup, strike, recover, stagger, frozen and dead. A sleeping enemy SHALL stay in idle. An awake enemy with a target SHALL chase it until it can attack, then telegraph, strike, recover and chase again after a cooldown. Stagger SHALL interrupt a wind-up. When the player is dead or absent awake enemies SHALL return to idle.

#### Scenario: Reference values <!-- scenario-id: enemies-shared-behaviour-states-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

```mermaid
stateDiagram-v2
  [*] --> idle: spawned asleep
  idle --> chase: pack wakes
  chase --> windup: cooldown 0, in reach, line of sight
  windup --> strike: wind-up steps done
  strike --> recover: active steps done
  recover --> chase: recover steps done, cooldown set
  chase --> stagger: stagger bar at 100
  windup --> stagger: stagger bar at 100
  recover --> stagger: stagger bar at 100
  stagger --> chase: 12 steps, elites and bosses 40
  chase --> frozen: Freeze Dodge Cue
  frozen --> chase: 108 steps
  chase --> idle: player dead or absent
  chase --> dead: health 0
  windup --> dead: health 0
  dead --> [*]: corpse, then foam
```

Attack timing per kind (steps; 60 steps are one second). The shortest gap is wind-up plus the longer of 1 and active minus 1, plus recover, plus cooldown. An attack that takes more than 8 % of the health of a character at the enemy's level (affixes, deeper floors) warns for at least 30 steps, and every strike of an elite for at least 39, see `combat-fairness`.

| Kind | Wind-up (telegraph) | Active | Recover | Cooldown | Shortest gap between telegraph events | Wind-up in seconds |
|---|---|---|---|---|---|---|
| Proxy Frame | 20 | 3 | 18 | 40 | 80 | 0.33 |
| Runner | 30 | 8 | 24 | 50 | 111 | 0.50 |
| Enforcer | 36 | 3 | 30 | 60 | 128 | 0.60 |
| Heretic | 24 (plus 40 flight) | 1 | 30 | 90 | 145 | 0.40 (1.07 to impact) |
| Drone | 18 | 1 | 20 | 70 | 109 | 0.30 |
| Understudy | 40, 34 or 50 by attack | 4, 21 or 1 | 40, 36 or 30 | 50 | varies | 0.57, 0.67 or 0.83 |

#### Scenario: Every strike is telegraphed
- **WHEN** any enemy begins an attack
- **THEN** a telegraph event with the attack shape and `steps` equal to its wind-up is emitted at least 18 steps before the damaging step

#### Scenario: Stagger cancels the strike
- **WHEN** a lesser enemy is staggered 5 steps into its wind-up
- **THEN** it does not strike, returns to chase after 12 steps, and its next strike has a marker of its own

#### Scenario: Cooldown spaces attacks
- **WHEN** a Proxy Frame stands next to a player who does not move
- **THEN** telegraph events come at least 80 steps apart

#### Scenario: Dead player calms the room
- **WHEN** the player dies
- **THEN** every awake enemy is in idle within one step

#### Scenario: Frozen is not hit-stunned twice
- **WHEN** a frozen enemy is hit
- **THEN** it stays frozen for the rest of its 108 steps
