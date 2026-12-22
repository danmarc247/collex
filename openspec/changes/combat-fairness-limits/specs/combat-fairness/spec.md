## ADDED Requirements

### Requirement: Death explosions warn first
An enemy that explodes on death SHALL mark the full radius on the ground for at least 48 steps before the explosion. The explosion SHALL use the marked place and radius, and an active dodge SHALL avoid it.

#### Scenario: Time to leave
- **WHEN** a volatile elite dies next to the player, who walks straight away at base speed from step 10
- **THEN** the explosion deals no damage

#### Scenario: Standing still
- **WHEN** the player stays inside the marker
- **THEN** the explosion hits once, at least 48 steps after the death

### Requirement: Minimum warning
Every enemy attack that can take more than 8 % of maximum health of a character at the enemy's level without armour SHALL show its marker for at least 30 steps before damage; other attacks SHALL warn for at least 18 steps. A damaging pool SHALL show its true radius the whole time it is active. The burn aura of an enemy SHALL show its true radius while the player is inside it or at most 2 m from its rim, so that a crowd does not cover the floor.

#### Scenario: Roster check
- **WHEN** every attack of every reachable enemy kind is triggered in a test
- **THEN** no hit lands sooner than its minimum warning, and the marker covers the place of the hit

#### Scenario: Aura visible
- **WHEN** an enemy with a burn aura is awake and the player is at most 2 m from the rim
- **THEN** the view receives an area whose radius equals the damage radius

### Requirement: Upper limit for one hit
One hit SHALL take at most 60 % of maximum health from a character whose level is at or above the enemy's level, before armour. Attacks with a marker of 60 steps or more MAY take up to 90 %.

#### Scenario: Boss phase 3
- **WHEN** the strongest phase 3 attack of each zone boss hits a character of the same level without armour
- **THEN** the loss is at most 60 %, or at most 90 % when the marker ran for 60 steps or more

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

### Requirement: Attacker limit
At most 6 enemies SHALL be in the wind-up or strike of a melee attack against the player at once. Waiting enemies SHALL circle or close in, and bosses and elites SHALL be served first.

#### Scenario: Woken pack
- **WHEN** 20 stand-ins reach the player at once
- **THEN** at most 6 are in wind-up or strike in every step

#### Scenario: Elite first
- **WHEN** an elite and 10 normal enemies want to attack and one place is free
- **THEN** the elite takes it
