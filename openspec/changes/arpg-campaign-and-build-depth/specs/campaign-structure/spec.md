# Capability: Campaign Structure

## ADDED Requirements

### Requirement: Act-by-Act Directive State Machine
The campaign simulation SHALL model Installments I–IV as an `xstate` v5 machine of sequential Directives with typed stages (`talk`, `clear_sector`, `interact_terminal`, `defeat_boss`). Completing all stages unlocks the next Directive or Act gate, and players may roll back to any completed Directive, deterministically resetting active sector progress.

#### Scenario: Completing a Directive advances the Act state machine and unlocks the next gate
- **GIVEN** a deterministic simulation at seed `7` on Act `1`, Directive `act1_d1` with final stage `interact_terminal`
- **WHEN** the player interacts with the target terminal and `step()` runs once
- **THEN** `snapshot().campaign.completedDirectives` includes `'act1_d1'`
- **AND** `snapshot().campaign.activeDirectiveId` equals `'act1_d2'`
- **AND** `snapshot().campaign.unlockedGates` includes `'sector_02_bulkhead'`

#### Scenario: Rolling back to a completed Directive resets active sector progress deterministically
- **GIVEN** a campaign state with `act1_d1` completed and `act1_d2` active with partial progress
- **WHEN** `selectCampaignDirective(sim, 'act1_d1')` is invoked and `step()` runs once
- **THEN** `snapshot().campaign.activeDirectiveId` equals `'act1_d1'`
- **AND** `snapshot().campaign.activeStageIndex` equals `0`
- **AND** `snapshot().campaign.completedDirectives` still retains `'act1_d1'`

### Requirement: Transit Relay Network
Sectors SHALL contain discoverable Transit Relays. Activating a relay permanently adds its `relayId` to `campaign.unlockedRelays` and allows instant transit between any unlocked relays across sectors and unlocked Acts without re-traversing cleared maps.

#### Scenario: Activating a Transit Relay permanently unlocks cross-sector travel
- **GIVEN** Unit K-04 stands within `2.0 m` of locked relay `'relay_s02_concourse'`
- **WHEN** the `interact` action triggers and `step()` runs once
- **THEN** `snapshot().campaign.unlockedRelays` includes `'relay_s02_concourse'`
- **AND** invoking `transitToRelay(sim, 'relay_outpost_01')` moves K-04 to `'sector_outpost_01'` on the next step

#### Scenario: Locked Transit Relays reject travel requests
- **GIVEN** `'relay_s03_foundry'` is not present in `snapshot().campaign.unlockedRelays`
- **WHEN** `transitToRelay(sim, 'relay_s03_foundry')` is invoked
- **THEN** the request returns `{ ok: false, reason: 'relay_locked' }`
- **AND** `snapshot().campaign.currentSectorId` remains unchanged

### Requirement: Outpost Return Tether
Unit K-04 SHALL channel an Outpost Return Tether over `180` fixed steps (`3.0 s`) to transit to the current Act's Sector Outpost while anchoring a return beacon at the exact field coordinates. Taking any hit damage interrupts channeling; interacting with the Outpost beacon returns K-04 to the anchored coordinates.

#### Scenario: Completed Return Tether transits to Outpost and preserves return coordinates
- **GIVEN** Unit K-04 is in `'sector_01_drain'` at `(14, 0, -8)` with no incoming damage
- **WHEN** the `returnTether` action is triggered and `step()` runs for `180` steps
- **THEN** `snapshot().campaign.currentSectorId` equals `'sector_outpost_01'`
- **AND** `snapshot().campaign.tetherAnchor` equals `{ sectorId: 'sector_01_drain', x: 14, z: -8 }`
- **AND** interacting with the Outpost beacon returns K-04 to `(14, 0, -8)` in `'sector_01_drain'`

#### Scenario: Incoming damage interrupts Return Tether channeling
- **GIVEN** Unit K-04 has channeled `90` steps of the Return Tether in `'sector_01_drain'`
- **WHEN** a hostile hit deals `> 0` damage to K-04 and `step()` runs once
- **THEN** `snapshot().campaign.tetherChannelSteps` resets to `0`
- **AND** `snapshot().campaign.currentSectorId` remains `'sector_01_drain'`

### Requirement: Automated Checkpoint Respawn
Crossing sector thresholds, completing Directive stages, or entering Boss Bulkheads SHALL record a deterministic Checkpoint (`sectorId`, `x`, `z`, `directiveId`, `stageIndex`). On fatal damage, K-04 SHALL revive at the last Checkpoint with full HP, full Capacitor Shield, and intact Directive progress.

#### Scenario: Fatal damage revives Unit K-04 at the last recorded Checkpoint
- **GIVEN** Unit K-04 triggered Checkpoint `{ sectorId: 'sector_01_drain', x: 6, z: 4 }` and then moved to `(24, 0, 18)`
- **WHEN** K-04 takes fatal damage and `reviveAtCheckpoint(sim)` is invoked with `step()`
- **THEN** `snapshot().player.hp` equals `snapshot().player.maxHp`
- **AND** `snapshot().player.x` equals `6` and `snapshot().player.z` equals `4`
- **AND** `snapshot().campaign.activeDirectiveId` is preserved

### Requirement: Dynamic Mid-Sector Field Events
Seeded sector generation SHALL place optional mid-sector Field Events (`hold_relay`, `escort_drone`, `rigged_cache`, `elite_bounty`) evaluated by deterministic Sutra rules. Completing an event within its step window SHALL award bonus XP, fabrication currency, and a guaranteed tuned loot drop.

#### Scenario: Completing a timed Field Event awards deterministic bonus loot and currency
- **GIVEN** a seeded sector (`seed: 7`) with an active `hold_relay` Field Event requiring `300` survival steps and `6` wave kills
- **WHEN** all `6` event hostiles are defeated within `300` steps
- **THEN** `snapshot().campaign.activeFieldEvent.status` equals `'completed'`
- **AND** `snapshot().player.xp` increases by the event XP reward
- **AND** `snapshot().player.currencies.calibrator` increases by at least `1`

### Requirement: Sync Kill-Streak Escalation
Defeating hostiles within `240` steps (`4.0 s`) of the previous kill SHALL increment a Sync Streak counter. Reaching `15`, `30`, or `50` kills SHALL set the streak XP multiplier to `1.5`, `2.0`, or `3.0` respectively, awarding the accumulated bonus XP deterministically when the `240`-step decay timer expires.

#### Scenario: Sustained rapid kills trigger Sync Streak XP payout on timer expiry
- **GIVEN** Unit K-04 has `0` active Sync Streak and `0` bonus XP
- **WHEN** K-04 defeats `15` hostiles spaced `30` steps apart, then `step()` runs `240` steps with no kills
- **THEN** `snapshot().campaign.syncStreak.peakCount` equals `15`
- **AND** `snapshot().campaign.syncStreak.lastMultiplier` equals `1.5`
- **AND** `snapshot().player.xp` includes the `1.5x` Sync Streak bonus payout

### Requirement: Staged Boss Bulkhead Encounters
Each Act finale SHALL seal Unit K-04 inside a Boss Bulkhead arena upon entry. The boss SHALL transition through deterministic HP-threshold phases (`70%` and `35%`) with telegraphed pattern shifts and unseal the Act progression gate upon reaching `0` HP.

#### Scenario: Boss crosses phase threshold, shifts behavior, and unlocks Act gate on defeat
- **GIVEN** Unit K-04 enters Act `1` Boss Bulkhead where the boss starts at `100%` HP in phase `1`
- **WHEN** K-04 reduces boss HP to `65%` and then to `0%`
- **THEN** the boss transitions to `phase: 2` below `70%` HP and `phase: 3` below `35%` HP
- **AND** at `0%` HP `snapshot().campaign.bulkheadSealed` becomes `false`
- **AND** `snapshot().campaign.unlockedActs` includes `2`
