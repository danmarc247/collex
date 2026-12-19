# Spec: Outpost Hub Collapse and Collapse Zones (`installment5-hub-and-collapse-zones`)

## ADDED Requirements

### Requirement: Outpost Hub Collapse State
The simulation MUST track Outpost Hub hub collapse integrity, structural decay triggers, and fractured zone routing in src/sim/.

#### Scenario: Hub integrity degrades on Act V trigger
- **GIVEN** a player in Outpost Hub at 100% integrity
- **WHEN** Act V signal collapse triggers
- **THEN** Hub integrity reduces deterministically to 0 over planned steps and spawns fracture hazards.

### Requirement: Splintered Web Tensile Fracture Hazards
The simulation MUST execute tensile fracture and stress-strain calculations for the splintered web collapse zone.

#### Scenario: Splintered web struts collapse under load
- **GIVEN** a player traversing splintered web struts
- **WHEN** load exceeds structural threshold
- **THEN** struts fracture and damage units in simulation step.

### Requirement: Astrolabe Abyss Ring Arenas
The simulation MUST manage rotating astrolabe ring platforms, orbital alignment, and gravity vector shifts in astrolabe abyss.

#### Scenario: Astrolabe rings rotate and align platforms
- **GIVEN** astrolabe abyss active rings
- **WHEN** rotation reaches alignment phase
- **THEN** traversable paths bridge across ring gaps.

### Requirement: Synaptic Cortex Surge Zones
The simulation MUST execute high-voltage neural arcs and periodic synaptic surge pulses in synaptic cortex.

#### Scenario: Synaptic surge inflicts electrical buildup
- **GIVEN** a unit standing in active synaptic cortex conduits
- **WHEN** surge pulse ticks
- **THEN** unit receives deterministic electrical ailment buildup.

### Requirement: Wet Room Finale Chamber
The simulation MUST simulate fluid level accumulation, conduction hazards, and Act V escalation inside wet room finale.

#### Scenario: Wet room chamber floods and conducts current
- **GIVEN** wet room finale under flooding activation
- **WHEN** water level reaches active conduit height
- **THEN** electrified water deals continuous shock DoT.
