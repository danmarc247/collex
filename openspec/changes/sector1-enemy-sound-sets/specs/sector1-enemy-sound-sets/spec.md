# Spec: Sector 1 Enemy Sound Sets

## ADDED Requirements

### Requirement: Base Enemy Procedural Sound Sets
The engine SHALL synthesize unique procedural sound sets for each Sector 1 base enemy archetype (`standin`, `runner`, `drone`, `enforcer`, `heretic`) covering aggro, attack, hurt, and subtle movement events.

#### Scenario: Stand-In Combat Audio Trigger
- **WHEN** a Stand-In enemy triggers an aggro, attack, hurt, or movement event in simulation
- **THEN** the audio subsystem dispatches the corresponding procedural sound (`aggro_standin`, `attack_standin`, `hurt_standin`, or `move_standin`) with correct gains and parameters.

#### Scenario: Runner Mobility Audio Trigger
- **WHEN** a Runner enemy performs swift movement or attacks
- **THEN** the audio subsystem plays `aggro_runner`, `attack_runner`, `hurt_runner`, or `move_runner` matching its rapid kinetic profile.

#### Scenario: Drone Hover and Attack Audio Trigger
- **WHEN** a Drone enemy engages or fires a projectile
- **THEN** the audio subsystem plays `aggro_drone`, `attack_drone`, `hurt_drone`, or `move_drone` featuring electronic oscillating pulses and rotor hums.

#### Scenario: Enforcer Heavy Impact Audio Trigger
- **WHEN** an Enforcer performs a heavy attack or sustains damage
- **THEN** the audio subsystem plays `aggro_enforcer`, `attack_enforcer`, `hurt_enforcer`, or `move_enforcer` with deep seismic and metallic weights.

#### Scenario: Heretic Defector Resonance Audio Trigger
- **WHEN** a Signal Defector casts or moves
- **THEN** the audio subsystem plays `aggro_heretic`, `attack_heretic`, `hurt_heretic`, or `move_heretic` with eerie resonant sweeps.

---

### Requirement: Sector 1 Boss Sound Set
The engine SHALL provide dedicated high-fidelity boss sound cues for `ochre_sovereign` covering telegraph, attack, phase transitions, and death.

#### Scenario: Sovereign Boss Telegraph and Attack
- **WHEN** `ochre_sovereign` initiates a boss telegraph or attack
- **THEN** the engine plays `telegraph_ochre_sovereign` or `attack_ochre_sovereign` with deep sub-bass and heavy reverb.

#### Scenario: Sovereign Boss Phase Transition and Death
- **WHEN** `ochre_sovereign` transitions phases or collapses in defeat
- **THEN** the engine plays `phase_ochre_sovereign` or `death_ochre_sovereign` respectively.

---

### Requirement: Rare Elite Affix Sound Cues
The engine SHALL synthesize distinct audio cues for all 6 Sector 1 Rare Elite affixes (`thermal_slag`, `arc_conductor`, `corrosive_leak`, `armored_bulwark`, `pack_commander`, `volatile_sump`).

#### Scenario: Rare Affix Audio Activation
- **WHEN** an elite enemy with an affix triggers its signature effect or action
- **THEN** the engine dispatches `affix_thermal_slag`, `affix_arc_conductor`, `affix_corrosive_leak`, `affix_armored_bulwark`, `affix_pack_commander`, or `affix_volatile_sump`.
