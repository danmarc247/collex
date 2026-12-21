# Spec: installment5-enemies-and-finale-boss

## Purpose

Defines Sector 5 endgame enemy roster behaviors, the multi-phase Wet Room Finale Capstone Boss encounter, Tier 5/6 Paradox boss rewards, and the campaign ending transition.

## Requirements

### Requirement: Endgame Enemy Roster Mechanics
The simulation SHALL define deterministic behaviors, combat stats, and attack patterns for synaptic weavers, astrolabe arbiters, and void fracture hounds.

#### Scenario: Synaptic weaver teleport strike and tether
- **Given** a synaptic weaver targeting the player in fixed-step simulation,
- **When** distance exceeds threshold,
- **Then** the weaver executes a deterministic teleport blink and fires a tether beam that applies stacking anomaly buildup.

#### Scenario: Astrolabe arbiter kinetic shielding and orbital barrage
- **Given** an astrolabe arbiter with active kinetic shielding,
- **When** player attacks strike the shield,
- **Then** damage is deflected until shield depletion, triggering an orbital projectile barrage counter-attack.

#### Scenario: Void fracture hound pounce and temporal distortion
- **Given** a void fracture hound closing in on the player,
- **When** the hound pounces,
- **Then** it creates a local temporal distortion field slowing player movement speed for 60 simulation steps.

### Requirement: Wet Room Finale Capstone Boss Multi-Phase Encounters
The simulation and engine SHALL implement the multi-phase Wet Room Finale Capstone Boss, the Pale Sovereign, with distinct phase transitions, arena hazards, and terminal attack sequences.

#### Scenario: Phase 1 wet room containment breach and resonance shockwaves
- **Given** the Pale Sovereign entering Phase 1,
- **When** boss health crosses 75%,
- **Then** it pulses periodic resonance shockwaves across the chamber floor, requiring timed jumps over energy rings.

#### Scenario: Phase 2 dimensional folding and void shard summons
- **Given** the Pale Sovereign entering Phase 2,
- **When** boss health crosses 40%,
- **Then** it folds dimensional geometry, summoning void fracture hound packs while casting sweeping laser sweeps.

#### Scenario: Phase 3 terminal core exposure and final overload
- **Given** the Pale Sovereign entering Phase 3,
- **When** boss health reaches 0% in terminal state,
- **Then** the core exposes its vulnerable singularity for a final 300-step countdown window before triggering final victory sequence.

### Requirement: Tier 5/6 Paradox Rewards and Ending Transition
The game SHALL grant Tier 5/6 Paradox reward payouts upon defeating the Pale Sovereign and execute the final ending sequence transition.

#### Scenario: Granting Tier 5/6 Paradox rewards on boss defeat
- **Given** the Pale Sovereign defeat event,
- **When** simulation processes the victory reward tick,
- **Then** player inventory receives high-tier Paradox modules and permanent stat catalysts.

#### Scenario: Triggering final ending transition sequence
- **Given** completion of the final boss countdown and reward payout,
- **When** the end sequence state triggers,
- **Then** the game fades out to the credits / endgame summary screen without stalling or dropping frames.
