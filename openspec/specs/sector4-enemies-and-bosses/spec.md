# sector4-enemies-and-bosses Specification

## Purpose

Defines the Sector IV enemies, elite affixes and boss phases, with every ability drawn as it acts.

## Requirements

### Requirement: Drafting Drones Ranged Suppression
Drafting drones SHALL patrol zones and execute ranged suppression attacks, firing deterministic volleys of three bolts toward predicted player positions in `src/sim`. All drones of a zone SHALL share one budget of at most 3 volleys per 60 steps, so a swarm stays readable.

#### Scenario: Drafting drone fires projectile volley at player prediction
- **Given** a drafting drone entity and player entity within line-of-sight in `src/sim`
- **When** simulation advances by `60` fixed steps
- **Then** the drone spawns a projectile with deterministic trajectory toward player velocity vector

---

### Requirement: Cryo-Lock Wardens Area Denial
Cryo-lock wardens SHALL deploy directional energy shields and release localized freezing pulses that apply stacking chill buildup to the player. Each pulse SHALL be announced 45 steps ahead, SHALL need an unbroken shield, and SHALL be avoidable by leaving its radius or dodging. Chill SHALL slow the player's walk by up to 50 %, decay over time, and at 100 SHALL slow the walk by 75 % for 60 steps and then reset.

#### Scenario: Cryo-lock warden releases freezing pulse
- **Given** a cryo-lock warden entity with active energy shield
- **When** warden triggers its freezing pulse ability in simulation step
- **Then** a player within the radius receives deterministic chill buildup that is stronger the closer they are

---

### Requirement: Vellum Phantoms Stealth Ambush
Vellum phantoms SHALL maintain a cloaked state until initiating a dash-strike ambush attack, revealing themselves and applying vulnerability debuffs.

#### Scenario: Vellum phantom breaks stealth for ambush strike
- **Given** a cloaked vellum phantom within melee range of player
- **When** ambush condition is met in simulation step
- **Then** phantom exits stealth, executes high-damage strike, and applies vulnerability status

---

### Requirement: Monochrome Auditors Drain Mechanics
Monochrome auditors SHALL project drain fields that consume player stamina or resource meters while maintaining defensive barriers. Drains of several enemies SHALL NOT add up; only the strongest one counts.

#### Scenario: Monochrome auditor drains player meter
- **Given** an active monochrome auditor projecting a drain aura
- **When** player remains inside the drain field for `30` simulation steps
- **Then** player resource meter decreases deterministically while auditor barrier regenerates

---

### Requirement: Rare Affix Packs for Elite Encounters
Elite enemies SHALL be spawned with randomized rare affix packs (refracted, volatile, reinforced, silencing) that modify their combat parameters.

#### Scenario: Elite enemy spawns with volatile affix
- **Given** an elite enemy spawned with the volatile affix
- **When** enemy HP reaches zero in simulation
- **Then** enemy triggers a delayed deterministic explosive burst dealing damage in radius

---

### Requirement: Bleached Space Zone Bosses and Capstone Boss
Bleached Space zone bosses and the Capstone Boss SHALL execute multi-phase scripted combat patterns with clear telegraphs, hazard spawns, and phase transitions based on HP thresholds.

#### Scenario: Capstone Boss transitions to Phase 2 at HP threshold
- **Given** Capstone Boss at `50%` HP in deterministic simulation
- **When** simulation step crosses the HP threshold
- **Then** boss enters Phase 2, clears existing hazards, and spawns reinforcement drafting drones

### Requirement: Sector IV abilities SHALL be visible while they act
Every ability of an enemy, elite or boss of Sector IV that blocks, hurts, slows or drains the player, or that makes a hit do nothing, SHALL be drawn from the simulation state: for as long as the state lasts and not longer, and with the size the simulation tests. Shape or motion SHALL carry the meaning, not colour alone. An attack marker SHALL never be covered by another effect.

#### Scenario: Turning beams show the floor they will pass
- **Given** the warning of the overexposure sweep
- **When** the four beams fire and turn
- **Then** every point they touch lies inside the floor marked during the warning.
