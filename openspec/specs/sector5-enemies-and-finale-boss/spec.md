# sector5-enemies-and-finale-boss Specification

## Purpose

Defines the Sector V enemies, the Pale Sovereign fight in the Wet Room, its first-defeat rewards and the ending.

## Requirements

### Requirement: Endgame enemy roster behavior SHALL be simulated
The simulation SHALL define deterministic behaviors, combat stats, and attack patterns for synaptic weavers, astrolabe arbiters, and void fracture hounds. These behaviors SHALL run in play, SHALL be shown on the floor before they hit, and SHALL share a budget per zone so a swarm stays readable.

#### Scenario: Synaptic weaver teleport strike and tether
- **Given** a synaptic weaver targeting the player in fixed-step simulation,
- **When** distance exceeds threshold,
- **Then** the weaver executes a deterministic teleport blink and fires a tether beam that applies stacking anomaly buildup,
- **And** the tether deals no damage, but each full meter adds a stack (at most 5) of 5 % more damage taken until 300 steps pass without a tether hit.

#### Scenario: Astrolabe arbiter kinetic shielding and orbital barrage
- **Given** an astrolabe arbiter with active kinetic shielding,
- **When** player attacks strike the shield,
- **Then** damage is deflected until shield depletion, triggering an orbital projectile barrage counter-attack that is announced 24 steps ahead.

#### Scenario: Void fracture hound pounce and temporal distortion
- **Given** a void fracture hound closing in on the player,
- **When** the hound pounces,
- **Then** it creates a local temporal distortion field slowing player movement speed for 60 simulation steps.

### Requirement: Wet Room finale capstone boss SHALL have multi-phase encounters
The simulation and engine SHALL implement the multi-phase Wet Room Finale Capstone Boss, the Pale Sovereign, with distinct phase transitions, arena hazards, and terminal attack sequences.

#### Scenario: Phase 1 wet room containment breach and resonance shockwaves
- **Given** the Pale Sovereign entering Phase 1,
- **When** boss health crosses 75%,
- **Then** it pulses periodic resonance shockwaves across the chamber floor, and a dodge carries the player through a ring unhurt.

#### Scenario: Phase 2 folded room and sweeping lasers
- **Given** the Pale Sovereign entering Phase 2,
- **When** boss health crosses 40%,
- **Then** it announces that the room folds and sweeps lasers across the floor, each drawn with the area it hits.

#### Scenario: Phase 3 terminal core exposure and final overload
- **Given** the Pale Sovereign entering Phase 3,
- **When** boss health reaches 0% in terminal state,
- **Then** the core exposes its vulnerable singularity for a final 300-step countdown window before triggering final victory sequence.

### Requirement: Tier 5 and 6 paradox rewards SHALL trigger ending transition
The game SHALL grant Tier 5/6 Paradox reward payouts on the first defeat of the Pale Sovereign per character. Only the story fight SHALL start the ending transition. Subsequent defeats SHALL use ordinary boss loot. Leaving the arena after victory SHALL return the player to Outpost V in free roam without automatically opening credits or a summary screen.

#### Scenario: Granting Tier 5/6 Paradox rewards on boss defeat
- **Given** the first Pale Sovereign defeat event for this character,
- **When** simulation processes the victory reward tick,
- **Then** player inventory receives high-tier Paradox modules and permanent stat catalysts.

#### Scenario: Triggering final ending transition sequence
- **Given** completion of the final boss countdown and reward payout,
- **When** the end sequence state triggers,
- **Then** the closing dialogue plays, the ending is saved at once, and the character returns to Outpost V for free roam without credits or a summary screen.

### Requirement: Sector V abilities SHALL be visible while they act
Every ability of an enemy, elite or boss of Sector V that blocks, hurts, slows or drains the player, or that makes a hit do nothing, SHALL be drawn from the simulation state: for as long as the state lasts and not longer, and with the size the simulation tests. Shape or motion SHALL carry the meaning, not colour alone. An attack marker SHALL never be covered by another effect.

#### Scenario: Every bolt of a barrage has a lane
- **Given** an Astrolabe Arbiter whose shield has just been broken
- **When** the barrage fires
- **Then** eight lanes were marked for the whole warning, and each bolt flies along one of them.
