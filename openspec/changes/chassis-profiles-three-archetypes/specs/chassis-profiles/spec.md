# Spec Delta

## ADDED Requirements

### Requirement: Chassis Profiles Terminology and Archetypes
The system SHALL provide three reconfigurable Chassis Profiles named Vanguard Breacher, Arc Technician, and Optic Marksman, and players MUST NEVER encounter the word class or classes in player-facing text or requirements.

#### Scenario: Selecting and viewing profile names
- **WHEN** the player accesses character profile configuration in outposts or character sheet
- **THEN** the interface displays Vanguard Breacher, Arc Technician, and Optic Marksman as Chassis Profiles without any references to character classes

### Requirement: Universal Equipment Equippability Across Profiles
The system SHALL ensure that 100% of weapons, armor, lanyards, Optic Lenses, and Cue Cores remain universally equippable across all three Chassis Profiles without profile-specific equipment restrictions.

#### Scenario: Equipping items across different profiles
- **WHEN** the player switches between Vanguard Breacher, Arc Technician, and Optic Marksman profiles while holding diverse weapons, armor, and gear
- **THEN** all items remain fully equippable and usable without restriction on any active chassis profile

### Requirement: Reconfigurable Calibration Bench Access in Outposts
The system SHALL allow players to select an initial Chassis Profile at campaign start and reconfigure to any other Chassis Profile at Dr. Maren Solis's Calibration Bench in any Outpost, where reconfiguration is free during Levels 1 to 5 and incurs a modest Scrip or Alloy fee at Level 6 and above while preserving all gear, level, and campaign progress.

#### Scenario: Reconfiguring profile at outpost calibration bench
- **WHEN** the player interacts with Dr. Maren Solis's Calibration Bench at level 6 or higher and selects a new Chassis Profile
- **THEN** the system deducts the required Scrip/Alloy fee, switches the active profile, and preserves all inventory, equipment, level, and campaign progression

### Requirement: Early Game Stat Divergence Curve
The system SHALL apply minimal early game stat modifiers providing approximately 3% to 5% flavor during Levels 1 to 5, granting Vanguard Breacher +5% stagger buildup and subtle melee poise.

#### Scenario: Early game stat application at level 3
- **WHEN** a player character at Level 3 activates the Vanguard Breacher profile
- **THEN** the simulation applies +5% stagger buildup and subtle melee poise modifiers to the character state

### Requirement: Arc Technician Early Game Modifiers
The system SHALL grant Arc Technician +5% ailment buildup and +4% energy regen during Levels 1 to 5.

#### Scenario: Arc technician early game stats
- **WHEN** a player character at Level 4 activates the Arc Technician profile
- **THEN** the simulation applies +5% ailment buildup and +4% energy regen modifiers

### Requirement: Optic Marksman Early Game Modifiers
The system SHALL grant Optic Marksman +3% base crit chance and +1 m telemetry detection radius during Levels 1 to 5.

#### Scenario: Optic marksman early game stats
- **WHEN** a player character at Level 2 activates the Optic Marksman profile
- **THEN** the simulation applies +3% base crit chance and +1 m telemetry detection radius modifiers

### Requirement: Mid Game Tactical Identity for Vanguard Breacher
The system SHALL grant Vanguard Breacher Impact Momentum during Levels 6 to 15, providing dodge-through kinetic pulse and close-range crits that refund energy and stack brief armor plating.

#### Scenario: Vanguard breacher mid game keystone trigger
- **WHEN** a Level 10 Vanguard Breacher executes a dodge-through kinetic pulse or close-range crit
- **THEN** the system refunds energy and applies brief armor plating stacks

### Requirement: Mid Game Tactical Identity for Arc Technician
The system SHALL grant Arc Technician Conductive Relay during Levels 6 to 15, causing ailment applications to arc to nearby hostiles within 4.5 m and providing faster 1 to 4 skill cooldown recovery per active ailment.

#### Scenario: Arc technician mid game conductive relay trigger
- **WHEN** a Level 10 Arc Technician applies an ailment to a hostile within 4.5 meters
- **THEN** the ailment arcs to nearby hostiles and accelerates skill cooldown recovery

### Requirement: Mid Game Tactical Identity for Optic Marksman
The system SHALL grant Optic Marksman Telemetry Lock during Levels 6 to 15, allowing brief stillness or dodge-pivots to lock an optical reticle that ramps precision crit damage and projectile/shockwave velocity.

#### Scenario: Optic marksman mid game telemetry lock trigger
- **WHEN** a Level 10 Optic Marksman maintains brief stillness or executes dodge-pivots
- **THEN** the optical reticle locks and ramps precision crit damage and velocity

### Requirement: Endgame Keystone Engine for Vanguard Breacher
The system SHALL grant Vanguard Breacher Seismic Overdrive at Level 16 and above, causing stagger breaks to trigger chained kinetic detonations scaling with Armor + Damage.

#### Scenario: Vanguard breacher endgame seismic overdrive trigger
- **WHEN** an endgame Vanguard Breacher achieves a stagger break on a hostile
- **THEN** the system triggers chained kinetic detonations scaling with Armor and Damage

### Requirement: Endgame Keystone Engine for Arc Technician
The system SHALL grant Arc Technician Harmonic Overload at Level 16 and above, causing multi-ailment detonations to trigger self-propagating Signal Cascades amplifying all 1 to 4 item-granted skills.

#### Scenario: Arc technician endgame harmonic overload trigger
- **WHEN** an endgame Arc Technician triggers a multi-ailment detonation
- **THEN** the system initiates self-propagating Signal Cascades amplifying item-granted skills

### Requirement: Endgame Keystone Engine for Optic Marksman
The system SHALL grant Optic Marksman Zero-Latency Execution at Level 16 and above, converting consecutive critical hits into Aperture Overclock that generates guaranteed precision echoes and boss weak-point multipliers.

#### Scenario: Optic marksman endgame zero latency execution trigger
- **WHEN** an endgame Optic Marksman lands consecutive critical hits building Aperture Overclock
- **THEN** excess crit chance is converted into guaranteed precision echoes and heightened weak-point multipliers

### Requirement: Pure Simulation and Persistent Storage of Chassis Profile ID
The system SHALL implement a deterministic pure-sim module at src/sim/systems/chassisProfiles.ts that calculates profile modifiers and keystone triggers without using Math.random(), Date.now(), or frame deltas, and persists the active profile cleanly in adaptive SaveData via chassisProfileId.

#### Scenario: Pure simulation step execution
- **WHEN** the simulation step processes character combat events with an active chassis profile
- **THEN** profile modifiers and combat triggers compute deterministically based solely on fixed simulation state and inputs
