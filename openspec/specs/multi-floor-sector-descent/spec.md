# multi-floor-sector-descent Specification

## Purpose

How a Zone leads down over several floors without a way back.

## Requirements

### Requirement: Sequential Multi-Floor Sector Descent
The sector descent system MUST organize each Sector Zone into 3 to 5 sequential sub-levels (floors/decks) sharing a regional tileset, lighting, and enemy ecology.

#### Scenario: Sector Zone Floor Initialization
- **WHEN** a Sector Zone is initialized with a zone seed and total floors between 3 and 5
- **THEN** the simulation initializes floor 1 of N with regional tileset parameters and records the active floor.

### Requirement: One-Way Forward Descent Gate and Sealing
On floors 1 through N-1, clearing all hostiles MUST open the One-Way Forward Descent Gate to floor k+1, and cleared floors MUST be permanently sealed behind Unit K-04. The gate SHALL open within six walkable hex steps of the player at the last fight. The same rule SHALL apply to extraction after the final boss.

#### Scenario: Opening Descent Gate and Sealing Cleared Floor
- **WHEN** remainingHostiles reaches 0 on floor k (where k < N)
- **THEN** the One-Way Forward Descent Gate opens, and stepping through seals floor k permanently against backtracking.

#### Scenario: Last fight far from the original gate
- **WHEN** the last hostile or the final boss falls far from the original gate
- **THEN** the open gate, interaction and map marker share one reachable location near the player and stay there

### Requirement: Escalating Floor Pacing and Constraints
Each deeper floor of a Zone MUST raise enemy health, enemy damage and loot quality by the floor index, the same in every run. The start of every floor MUST be clear: no enemy within 12 m of it and none in its sight within 20 m.

#### Scenario: Deterministic Escalation and Safety Buffer
- **WHEN** the player goes from floor k to floor k+1
- **THEN** the enemies of floor k+1 are stronger and its loot is better by the factors of that floor
- **AND** no enemy stands within 12 m of the start or in its sight within 20 m

### Requirement: Final Floor Boss Summoning and Extraction
On final floor N, emptying the floor MUST trigger the 120-step Local Sector Boss Summon Telegraph, and defeating the boss MUST unlock the Sector Extraction Gate and mark the zone cleared.

#### Scenario: Final Floor Boss Telegraph and Zone Clearance
- **WHEN** remainingHostiles reaches 0 on final floor N
- **THEN** a 120-step boss summon telegraph triggers, and defeating the spawned boss unlocks the Sector Extraction Gate and marks sector progress as cleared.

### Requirement: Orbital Transition and VFX Recording
Arriving on the next floor MUST play a fresh orbital glitch transition, except with reduced motion or reduced flashing. The effect MUST be listed as `floor_descent_transition` in the VFX registry, so that it can be previewed.

#### Scenario: Triggering Orbital Transition VFX
- **WHEN** Unit K-04 steps through an open Forward Descent Gate and the next floor is shown
- **THEN** the transition plays over it, and `vfxRegistry.ts` lists `floor_descent_transition`

### Requirement: HUD Integration for Floor Progress
The HUD MUST display current floor progress, descent gate status, and final floor indicators alongside active floor clearance gauges and straggler pings.

#### Scenario: Displaying Floor Progress in HUD
- **WHEN** the player views the active Sector Zone HUD during descent
- **THEN** it displays current floor progress (e.g. FLOOR 2/4), gate status, and final floor indicators.

### Requirement: Pure Simulation and Determinism
All multi-floor descent simulation logic in `src/sim/systems/sectorFloorDescent.ts` MUST be purely deterministic and free of Three.js, DOM access, `Math.random()`, and `Date.now()`.

#### Scenario: Verifying Pure Simulation Isolation
- **WHEN** the sector floor descent system runs simulation steps
- **THEN** it executes entirely without importing Three.js or DOM APIs and produces identical results given the same seed and input list.

### Requirement: Final pack pursuit
The last five living enemies of a campaign floor SHALL seek the player along walkable routes even beyond ordinary wake range. The gate SHALL remain closed until the existing clear conditions are met.

#### Scenario: Last five pursue without waiving the full clear
- **WHEN** five enemies remain after a campaign fight
- **THEN** the survivors wake and have navigation to the player while the gate stays shut
