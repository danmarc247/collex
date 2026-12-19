# Spec Delta

## Purpose

The Outpost-04 Ailment & Skill Calibration Rig provides a controlled training bay environment for safely testing ailment status effects, survival passive triggers, and item-granted active skills with zero permanent death risk.

## ADDED Requirements

### Requirement: Industrial hazard pads apply controlled ailment status effects
The simulation SHALL provide three interactive hazard pads in Outpost-04 (`thermal_coil`, `coolant_leak`, `arc_plate`) that safely accumulate Burn, Poison, and Shock status effects on the player entity over simulation ticks without causing player death.

#### Scenario: Player steps onto thermal coil pad
- **WHEN** player entity intersects `thermal_coil` hazard pad in Outpost-04
- **THEN** player status accumulates Burn ailment buildup and dynamic TSL glow activates without dropping HP below 1

#### Scenario: Player steps onto coolant leak pad
- **WHEN** player entity intersects `coolant_leak` hazard pad in Outpost-04
- **THEN** player status accumulates Poison ailment buildup with active visual indicators

#### Scenario: Player steps onto arc plate pad
- **WHEN** player entity intersects `arc_plate` hazard pad in Outpost-04
- **THEN** player status accumulates Shock ailment buildup with electric arc indicators

### Requirement: Dodge extinguishes burn and stim cleanses poison
The simulation SHALL handle player dodge actions extinguishing active Burn status and stim usage cleansing active Poison status while inside or outside the calibration bay.

#### Scenario: Dodge extinguishes burn status
- **WHEN** player executes dodge action while afflicted with Burn ailment
- **THEN** Burn status duration is immediately cleared and glow effect dissipates

#### Scenario: Stim cleanses poison status
- **WHEN** player uses healing stim while afflicted with Poison ailment
- **THEN** Poison status duration is immediately cleared

### Requirement: Simulate critical hit survival passive trigger switch
The simulation SHALL provide a safe trigger switch ("Simulate Critical Hit") that forces evaluation of survival passive chips (*Emergency Capacitor*, *Reactive Carapace*, *Evade Phase*, and *Kinetic Siphon*) and emits expected HUD and VFX/audio feedback cues.

#### Scenario: Trigger simulate critical hit switch
- **WHEN** player activates the survival passive trigger switch
- **THEN** simulation triggers passive chip evaluation and emits telemetry/HUD events without permanent HP loss

### Requirement: Instant energy and cooldown reset pad
The simulation SHALL provide an energy and cooldown reset pad beside the calibration bay that immediately resets all item-granted active skills (`1-2-3-4`) cooldown timers and restores full energy.

#### Scenario: Player steps on energy and cooldown reset pad
- **WHEN** player entity intersects the reset pad
- **THEN** all active skill cooldowns for slots 1, 2, 3, and 4 return to zero and player energy is fully restored

### Requirement: Read-only WebGPU and TSL pad indicators
The rendering engine SHALL render read-only WebGPU/TSL visual pad indicators for all calibration bay hazard pads and reset switches, supporting fallback mode (`?forceWebGL=1`).

#### Scenario: Rendering calibration rig in WebGL fallback mode
- **WHEN** game boots with `?forceWebGL=1`
- **THEN** calibration rig hazard pads render correctly via WebGL 2 fallback without throwing rendering errors

### Requirement: Deterministic pure-sim execution in hub calibration bay
The simulation module `src/sim/systems/hubCalibrationBay.ts` SHALL execute in fixed steps (1/60 s) deterministically without relying on `Math.random()` or `Date.now()`.

#### Scenario: Stepping simulation with hub calibration bay active
- **WHEN** simulation advances by 60 fixed steps with player on a hazard pad
- **THEN** ailment accumulation and passive triggers advance predictably and identically given the same input stream
