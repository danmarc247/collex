# Spec Deltas: Optic Marksman

## ADDED Requirements

### Requirement: Rail-Rifle Still-Crit Ramp
The Optic Marksman rig SHALL accumulate stability and critical strike chance when remaining stationary for consecutive simulation steps, resetting instantly upon movement or firing.

#### Scenario: Stationary charge accumulates crit ramp
- **GIVEN** an Optic Marksman rig with zero stability
- **WHEN** the rig remains stationary for 30 simulation steps
- **THEN** stability reaches 1.0 and critical strike chance increases by 50%

#### Scenario: Movement resets stability ramp
- **GIVEN** an Optic Marksman rig with active stability charge
- **WHEN** a movement input is applied for 1 simulation step
- **THEN** stability and crit ramp reset immediately to zero

---

### Requirement: Piercing Thermal Targeting Optics
The rail-rifle SHALL fire thermal piercing shots that traverse multiple entities when thermal optics mode is active, applying scaling damage per target penetrated.

#### Scenario: Thermal shot pierces multiple targets
- **GIVEN** thermal targeting optics are active and aligned with two aligned enemies
- **WHEN** the rail-rifle is fired
- **THEN** both enemies sustain piercing thermal damage in deterministic sequence

---

### Requirement: Precision Dodge-Cancel Reload
The rig SHALL support canceling the reload recovery lag via a precise dodge input window, maintaining partial ammo loaded and granting brief evasive i-frames.

#### Scenario: Dodge input cancels reload recovery
- **GIVEN** a rail-rifle reloading in progress
- **WHEN** a dodge input is triggered within the precise reload window
- **THEN** reload recovery lag is canceled and dodge execution starts immediately

---

### Requirement: Weakpoint Crit-Damage Scaling
Hits landing on enemy weakpoints with the rail-rifle SHALL scale critical damage multiplier dynamically based on current still-crit ramp and thermal stack count.

#### Scenario: Weakpoint hit scales critical damage
- **GIVEN** max still-crit ramp and thermal optics active
- **WHEN** a rail-rifle projectile strikes an enemy weakpoint
- **THEN** final damage output multiplies by the combined scaling factor deterministically
