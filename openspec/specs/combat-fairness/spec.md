# combat-fairness Specification

## Purpose

Keep hits readable and survivable: how long an attack warns, how much one hit may take and how many marked attacks run at once. Hits from enemies above the character follow `level-gap`.

## Requirements

### Requirement: Death explosions warn first
An enemy that explodes on death SHALL mark the full radius on the ground for at least 48 steps before the explosion. The explosion SHALL use the marked place and radius, and an active dodge SHALL avoid it.

#### Scenario: Time to leave
- **WHEN** a volatile elite dies next to the player, who walks straight away at base speed from step 10
- **THEN** the explosion deals no damage

#### Scenario: Standing still
- **WHEN** the player stays inside the marker
- **THEN** the explosion hits once, at least 48 steps after the death

### Requirement: Minimum warning
An enemy attack that can take more than 8 % of the maximum health of an unarmoured character at the enemy's level SHALL show its marker for at least 30 steps before damage, any other attack for at least 18, and every damaging strike of an elite for at least 39. A damaging pool SHALL always show its true radius. A burn aura SHALL show its true radius while the player is inside it or at most 2 m from its rim, so that a crowd does not cover the floor.

#### Scenario: Roster check
- **WHEN** every attack of every reachable enemy kind is triggered in a test
- **THEN** no hit lands sooner than its minimum warning, and the marker covers the place of the hit

#### Scenario: Elite strike
- **WHEN** an elite of any kind strikes a character at or above its level
- **THEN** its marker ran for at least 39 steps

#### Scenario: Aura visible
- **WHEN** an enemy with a burn aura is awake and the player is at most 2 m from the rim
- **THEN** the view receives an area whose radius equals the damage radius

### Requirement: Upper limit for one hit
One hit SHALL take at most 60 % of maximum health from a character whose level is at or above the enemy's level, before armour. The limit SHALL come after ailments that raise the damage taken, such as Shock. Attacks with a marker of 60 steps or more MAY take up to 90 %.

#### Scenario: Boss phase 3
- **WHEN** the strongest phase 3 attack of each zone boss hits a character of the same level without armour
- **THEN** the loss is at most 60 %, or at most 90 % when the marker ran for 60 steps or more

#### Scenario: Shocked
- **WHEN** a shocked character at full health takes a hit that shock lifts over the limit
- **THEN** the loss is at most 60 %, and the character survives

#### Scenario: Under-levelled
- **WHEN** an enemy 5 levels above the character hits
- **THEN** the limit does not apply

### Requirement: Grace after a heavy hit
After a hit of at least 15 % of maximum health the player SHALL take no direct damage for 18 steps. Ailment and hazard ticks SHALL continue. Refreshing the period while it runs SHALL not be possible.

#### Scenario: Two slams together
- **WHEN** two slams of 20 % land 5 steps apart
- **THEN** only the first one takes health

#### Scenario: Small hits
- **WHEN** ten hits of 3 % land within 18 steps
- **THEN** all ten take health

### Requirement: Marked attack limit
At most 3 marked attacks SHALL run at once within 8 m of the player, and two of them SHALL start at least 15 steps apart. Attacks of bosses and of the enemies they call in SHALL count but never wait. Elites SHALL be served first, then the enemy that has waited longest, then entity order. A waiting enemy SHALL keep moving, at the distance its waiting ability needs. A death explosion SHALL not count, because it can not wait.

#### Scenario: Crowd
- **WHEN** 12 awake enemies fight a player who stands still for 20 s
- **THEN** never more than 3 marked attacks run at once, every enemy attacks at least once, and no waiting enemy stands still for 30 steps

#### Scenario: Elite first
- **WHEN** an elite and 10 normal enemies want to attack and one place is free
- **THEN** the elite takes it

#### Scenario: Boss in a crowd
- **WHEN** all places are taken and a boss or one of its adds wants to attack
- **THEN** it attacks at once, and the next normal enemy waits at least 15 steps

#### Scenario: Waiting hounds
- **WHEN** 12 void fracture hounds fight a player who stands still for 20 s
- **THEN** they pounce at least 25 times

#### Scenario: Abilities of the late sectors
- **WHEN** 12 awake enemies of Sector IV or V use their abilities and normal attacks around a player who stands still for 20 s
- **THEN** never more than 3 marked attacks run at once, and two of them start at least 15 steps apart

### Requirement: Volatile trait by sector
From Sector II on, every enemy with the volatile trait SHALL explode on death with the marked explosion. Enemies of Sector I SHALL never have this trait, and elites up to level 9 SHALL have no trait at all, so that the start stays gentle.

#### Scenario: Sector III
- **WHEN** an enemy with the volatile trait dies in a Sector III zone
- **THEN** its explosion is marked and follows at least 48 steps later

#### Scenario: Sector I
- **WHEN** the traits of Sector I floors are rolled for many seeds
- **THEN** no enemy has the volatile trait
