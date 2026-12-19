# Capability: Sector 01 Boss Encounter

## ADDED Requirements

### Requirement: Boss Arena Lock-In and Intro Telegraph
The simulation SHALL trigger an automated arena lock-in gate when the player crosses the Sector 01 boss chamber threshold, instantiating the `VULC-9 SLAG CONSTRUCT` boss with `1000` HP, locking entry gates, and broadcasting a boss intro state with a `120`-step windup before combat initiation.

#### Scenario: Crossing threshold locks arena and initiates intro sequence
- **GIVEN** a simulation positioned immediately before the Sector 01 boss chamber entrance at seed `7`
- **WHEN** the player steps across the threshold coordinate and `step()` runs once
- **THEN** `snapshot().boss.active` is `true`
- **AND** `snapshot().boss.phase` is `0` (intro)
- **AND** `snapshot().boss.gateLocked` is `true`
- **AND** `sim.events` contains a `bossIntro` event with `bossId: 'vulc9_slag_construct'`

### Requirement: Multi-Phase Combat Choreography
The boss SHALL execute deterministic phase transitions based on HP thresholds: Phase 1 (100%–65% HP) featuring heavy slag slams with `60`-step telegraphs; Phase 2 (65%–30% HP) activating floor hazard zones and arc barrages; Phase 3 (<30% HP) entering enraged overdrive with `30%` faster attack cadence and spawning minion add waves.

#### Scenario: Phase transition triggers at 65% HP threshold
- **GIVEN** the boss is in Phase 1 with `650` HP
- **WHEN** incoming player damage reduces boss HP to `649` and `step()` runs
- **THEN** `snapshot().boss.phase` becomes `2`
- **AND** `sim.events` contains a `bossPhaseChange` event with `phase: 2`
- **AND** arena hazard zones become active in the sim state

#### Scenario: Enraged Phase 3 spawns add wave at sub-30% HP
- **GIVEN** the boss is in Phase 2 with `300` HP
- **WHEN** boss HP drops to `299` and `step()` runs
- **THEN** `snapshot().boss.phase` becomes `3`
- **AND** `snapshot().enemies.count` increases by `3` due to spawned slag add units

### Requirement: Deterministic Stagger and Vulnerability Windows
Successful execution of a player parry or dodging a telegraphed heavy slam SHALL build boss stagger gauge; when the gauge reaches `100%`, the boss enters a vulnerable stagger state for `180` steps where incoming damage is multiplied by `1.5x`.

#### Scenario: Stagger gauge completion triggers vulnerability window
- **GIVEN** the boss stagger gauge is at `95%` and the player successfully parries a slag slam
- **WHEN** `step()` runs
- **THEN** `snapshot().boss.staggered` is `true`
- **AND** `snapshot().boss.vulnerabilityMultiplier` equals `1.5`
- **AND** `snapshot().boss.remainingStaggerSteps` equals `180`

### Requirement: Defeat Reward and Outpost-04 Transition
When boss HP reaches `0`, the simulation SHALL record boss defeat, grant a guaranteed Tier 3+ weapon/gear drop, disburse scrip/tape/redactions payout, unlock the Sector 01 exit gate, and trigger the Outpost-04 debrief sequence.

#### Scenario: Boss defeat grants guaranteed rewards and triggers debrief
- **GIVEN** the boss is at `1` HP and takes a fatal hit
- **WHEN** `step()` runs
- **THEN** `snapshot().boss.defeated` is `true`
- **AND** `snapshot().inventory.tier3GearDropped` is `true`
- **AND** `snapshot().sector1.cleared` is `true`
- **AND** `sim.events` contains a `bossDefeated` event and a `triggerDebrief` event for Outpost-04
