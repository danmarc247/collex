# Spec Delta: Installment IV Enemies and Bosses

## ADDED Requirements

### Requirement 1: Drafting Drones Ranged Suppression
Drafting drones shall patrol zones and execute ranged suppression attacks, firing deterministic projectile volleys toward predicted player positions in `src/sim`.

#### Scenario: Drafting drone fires projectile volley at player prediction
- **Given** a drafting drone entity and player entity within line-of-sight in `src/sim`
- **When** simulation advances by `60` fixed steps
- **Then** the drone spawns a projectile with deterministic trajectory toward player velocity vector

---

### Requirement 2: Cryo-Lock Wardens Area Denial
Cryo-lock wardens shall deploy directional energy shields and release localized freezing pulses that apply stacking chill buildup to nearby entities.

#### Scenario: Cryo-lock warden releases freezing pulse
- **Given** a cryo-lock warden entity with active energy shield
- **When** warden triggers its freezing pulse ability in simulation step
- **Then** all entities within radius receive deterministic cryo buildup proportional to distance

---

### Requirement 3: Vellum Phantoms Stealth Ambush
Vellum phantoms shall maintain a cloaked state until initiating a dash-strike ambush attack, revealing themselves and applying vulnerability debuffs.

#### Scenario: Vellum phantom breaks stealth for ambush strike
- **Given** a cloaked vellum phantom within melee range of player
- **When** ambush condition is met in simulation step
- **Then** phantom exits stealth, executes high-damage strike, and applies vulnerability status

---

### Requirement 4: Monochrome Auditors Drain Mechanics
Monochrome auditors shall project drain fields that consume player stamina or resource meters while maintaining defensive barriers.

#### Scenario: Monochrome auditor drains player meter
- **Given** an active monochrome auditor projecting a drain aura
- **When** player remains inside the drain field for `30` simulation steps
- **Then** player resource meter decreases deterministically while auditor barrier regenerates

---

### Requirement 5: Rare Affix Packs for Elite Encounters
Elite enemies shall be spawned with randomized rare affix packs (refracted, volatile, reinforced, silencing) that modify their combat parameters.

#### Scenario: Elite enemy spawns with volatile affix
- **Given** an elite enemy spawned with the volatile affix
- **When** enemy HP reaches zero in simulation
- **Then** enemy triggers a delayed deterministic explosive burst dealing damage in radius

---

### Requirement 6: Bleached Space Zone Bosses and Capstone Boss
Bleached Space zone bosses and the Capstone Boss shall execute multi-phase scripted combat patterns with clear telegraphs, hazard spawns, and phase transitions based on HP thresholds.

#### Scenario: Capstone Boss transitions to Phase 2 at HP threshold
- **Given** Capstone Boss at `50%` HP in deterministic simulation
- **When** simulation step crosses the HP threshold
- **Then** boss enters Phase 2, clears existing hazards, and spawns reinforcement drafting drones
