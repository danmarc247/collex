# sector3-enemies-and-bosses Specification

## Purpose

Defines the Sector III enemies and bosses: behaviour, visible abilities and fair warnings.

## Requirements

### Requirement: Refractive Sentinels SHALL provide deterministic deflection
The simulation SHALL implement refractive sentinels that provide deterministic deflection and pulsing beam attacks.

#### Scenario: Refractive Sentinel deflects front-facing attacks
- **Given** a refractive sentinel in combat state facing the player
- **When** a projectile strikes the front-facing refractive shield within 45 degrees
- **Then** the projectile is deflected at a deterministic angle without damaging the sentinel

### Requirement: Prism Casters SHALL refract energy bolts
The simulation SHALL implement prism casters that refract incoming energy bolts into multi-directional scatter projectiles.

#### Scenario: Prism Caster splits incoming energy bolt
- **Given** an active prism caster receiving an energy projectile
- **When** the projectile contacts the caster's crystal core
- **Then** it fractures into 3 secondary scatter projectiles with reduced damage

### Requirement: Optic Stalkers SHALL feature stealth
The simulation SHALL implement optic stalkers that feature stealth cloaking and ambush strike mechanics.

#### Scenario: Optic Stalker breaks stealth on ambush strike
- **Given** an optic stalker in cloaked state within melee range of the player
- **When** the stalker initiates an ambush strike
- **Then** stealth drops, applying a vulnerability debuff and dealing burst damage

### Requirement: Monolith Wardens SHALL deploy barriers
The simulation SHALL implement monolith wardens that feature heavy defensive barriers and area denial beams.

#### Scenario: Monolith Warden deploys barrier field
- **Given** a monolith warden below 50% health
- **When** the warden triggers its defensive protocol
- **Then** an immovable energy barrier spawns, blocking movement and ranged projectiles

### Requirement: Rare Affix Packs SHALL modify elite enemies
The simulation SHALL support rare affix modifier packs that apply elite combat modifiers to enemies.

#### Scenario: Elite enemy spawns with Prism-Shielded affix
- **Given** an elite enemy spawn roll in Gallery zone
- **When** the Prism-Shielded affix is assigned
- **Then** the enemy gains periodic invulnerability pulses reflecting incoming status buildup

### Requirement: Gallery and Optic Zone Bosses SHALL feature unique tactical behaviors
The simulation SHALL implement the three Gallery and Optic zone bosses that feature unique tactical behaviors.

#### Scenario: Zone Boss executes refraction phase transition
- **Given** a zone boss reaching health thresholds (75%, 50%, 25%)
- **When** the health threshold is crossed
- **Then** the boss enters an invulnerable refraction phase while summoning sentinel minions

### Requirement: Capstone Boss Beam-Split Telegraphs SHALL manage multi-stage laser attacks
The simulation SHALL implement the Capstone Boss that features advanced multi-stage beam-split telegraph mechanics.

#### Scenario: Capstone Boss telegraphs and fires split laser
- **Given** the Capstone Boss charging its primary laser attack
- **When** the telegraph timer completes after 1.5 seconds
- **Then** the laser splits into 3 converging beams across the arena floor, dealing damage to targets in their path

### Requirement: Deterministic Simulation Compliance SHALL ensure identical runs
All enemy AI decisions, beam telegraphs, and affix rolls SHALL be fully deterministic per seed and fixed-step simulation loop.

#### Scenario: Determinism check across identical seed runs
- **Given** two separate simulation runs initialized with seed 42 and identical action inputs
- **When** 1,000 simulation steps execute with active enemies and bosses
- **Then** enemy positions, health values, and telegraph timers match identically

### Requirement: Sector III abilities SHALL be visible while they act
Every ability of an enemy, elite or boss of Sector III that blocks, hurts, slows or drains the player, or that makes a hit do nothing, SHALL be drawn from the simulation state: for as long as the state lasts and not longer, and with the size the simulation tests. Shape or motion SHALL carry the meaning, not colour alone. An attack marker SHALL never be covered by another effect.

#### Scenario: A wall is seen where it blocks
- **Given** a Monolith Warden that has raised its barrier
- **When** the view draws the next frame
- **Then** one column stands on every floor cell the barrier closed, and none is left when the barrier ends.

#### Scenario: A cloaked enemy stays fair
- **Given** a cloaked Optic Stalker that approaches the player
- **When** it hits
- **Then** it was fully visible for at least 30 steps before the hit.
