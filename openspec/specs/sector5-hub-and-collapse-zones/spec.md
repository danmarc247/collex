# sector5-hub-and-collapse-zones Specification

## Purpose

The hazards of the three Zones of Sector V.

## Requirements

### Requirement: Splintered Web Tensile Fracture Hazards
The simulation MUST place overloaded floor patches along the route of `splintered_web` that warn for at least 45 steps after the player steps on them and then break. A broken patch MUST stay walkable. These and the other hazards of Sector V MUST stay off in the campaign until the owner has approved them; Debug → REVIEW switches them on.

#### Scenario: Splintered web struts collapse under load
- **GIVEN** a player who steps onto an overloaded floor patch
- **WHEN** the warning ends
- **THEN** a player still on it takes one hit, and the patch slows walking for 180 steps.

### Requirement: Astrolabe Abyss Ring Arenas
The simulation MUST place ring beams along the route of `astrolabe_abyss`: after a warning of at least 45 steps a ring grows from the centre of the circle to its edge. It MUST hit the player at most once per cycle, and dodge frames MUST avoid it. The floor does not move.

#### Scenario: A ring beam hits once
- **GIVEN** a player standing still inside the circle of a ring beam
- **WHEN** the ring passes the player
- **THEN** the player is hit exactly once, and not before the ring arrives.

### Requirement: Synaptic Cortex Surge Zones
The simulation MUST place surge circles along the route of `synaptic_cortex` that, after a warning of at least 45 steps, release three pulses of electrical buildup and little damage.

#### Scenario: Synaptic surge inflicts electrical buildup
- **GIVEN** a unit standing in active synaptic cortex conduits
- **WHEN** surge pulse ticks
- **THEN** unit receives deterministic electrical ailment buildup.
