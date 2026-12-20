## ADDED Requirements

### Requirement: Sequential Multi-Floor Sector Descent
The sector descent system MUST organize each Sector Zone into 3 to 5 sequential sub-levels (floors/decks) sharing a regional tileset, lighting, and enemy ecology.

#### Scenario: Sector Zone Floor Initialization
- **WHEN** a Sector Zone is initialized with a zone seed and total floors between 3 and 5
- **THEN** the simulation initializes floor 1 of N with regional tileset parameters and records active floor state in the ECS world.

### Requirement: One-Way Forward Descent Gate and Sealing
On floors 1 through N-1, clearing all hostiles MUST open the One-Way Forward Descent Gate to floor k+1, and cleared floors MUST be permanently sealed behind Unit K-04.

#### Scenario: Opening Descent Gate and Sealing Cleared Floor
- **WHEN** remainingHostiles reaches 0 on floor k (where k < N)
- **THEN** the One-Way Forward Descent Gate opens, and stepping through seals floor k permanently against backtracking.

### Requirement: Escalating Floor Pacing and Constraints
Each deeper floor MUST deterministically scale enemy pack density, elite/hazard presence, and loot drop quality from the zone seed and floor index while strictly preserving safety buffers, scout caps, and rare spawn policy.

#### Scenario: Deterministic Escalation and Safety Buffer
- **WHEN** transitioning from floor k to floor k+1
- **THEN** enemy pack density and drop quality increase deterministically while maintaining >= 10 m entry safe buffer, <= 2 perimeter scout cap, and rareSpawnPolicy.

### Requirement: Final Floor Boss Summoning and Extraction
On final floor N, emptying the floor MUST trigger the 120-step Local Sector Boss Summon Telegraph, and defeating the boss MUST unlock the Sector Extraction Gate and mark the zone cleared.

#### Scenario: Final Floor Boss Telegraph and Zone Clearance
- **WHEN** remainingHostiles reaches 0 on final floor N
- **THEN** a 120-step boss summon telegraph triggers, and defeating the spawned boss unlocks the Sector Extraction Gate and marks sector progress as cleared.

### Requirement: Orbital Transition and VFX Recording
Stepping through a Forward Descent Gate MUST trigger a fresh orbital glitch transition variant and record the descent transition in the VFX registry.

#### Scenario: Triggering Orbital Transition VFX
- **WHEN** Unit K-04 steps through an open Forward Descent Gate
- **THEN** an orbital glitch transition is triggered and `floor_descent_transition` is recorded in vfxRegistry.ts.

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
