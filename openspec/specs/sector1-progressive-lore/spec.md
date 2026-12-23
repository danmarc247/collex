# sector1-progressive-lore Specification

## Purpose

TBD - created by archiving change sector1-progressive-lore-and-hub-exit-gate. Update Purpose after archive.

## Requirements

### Requirement: Initial Hub Lore and Locked Gate State (S-01)
On Sector 1 initialization at 0/3 cleared zones, the simulation MUST set `outpost2GateState` to `'locked_zones'`, seed initial Codex log `'log-sector-01'`, and arm only initial 0/3 operator beacons (Kroll briefing, Pell arrival, and Maren arrival calibration) with zero post-zone-1 leakage.

#### Scenario: Fresh session boots with 0/3 initial lore and locked gate
- **WHEN** a new Sector 1 session initializes with zero cleared zones and zero deaths
- **THEN** `outpost2GateState` MUST be `'locked_zones'`, `canAccessOutpost2` MUST be `false`, `'log-sector-01'` MUST be unlocked, and `getOperatorBeaconStates` MUST report unread arrival beats for `supervisor`, `merchant`, and `gaffer` without exposing post-zone-1 beats.

### Requirement: Progressive Zone Lore Unlocks Across 1/3 and 2/3 Clearances (S-02)
Clearing each Sector 1 combat zone MUST deterministically unlock that zone's Codex telemetry logs, operator debrief `'!'` beats, and Outpost-04 hologram node and plaque milestone while keeping `outpost2GateState` in `'locked_zones'` until all three zones are cleared.

#### Scenario: Clearing Zone 1 and Zone 2 progressively unlocks logs, beats, and diorama nodes
- **WHEN** `corroded_noir` clears (1/3) and then `subdeck_media` clears (2/3)
- **THEN** Zone 1 unlocks `'log-sector-02'`, `'log-sector-05'`, hologram node 1, and Zone 1 operator beats, Zone 2 unlocks `'log-sector-03'`, `'log-sector-04'`, hologram node 2, and Zone 2 operator beats, and `outpost2GateState` MUST remain `'locked_zones'`.

### Requirement: Third Zone Clear Gate Transition to Awaiting Exit Lore (S-03)
When the third Sector 1 combat zone transitions to `'cleared'`, the simulation MUST unlock Zone 3 Codex logs, light all three hologram nodes and plaques, arm the mandatory pre-exit authorization beats, and transition `outpost2GateState` to `'awaiting_exit_lore'` while keeping Outpost II travel locked.

#### Scenario: Clearing the final zone enters awaiting_exit_lore without opening Outpost II
- **WHEN** all three Sector 1 zones (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) reach `'cleared'`
- **THEN** `outpost2GateState` MUST become `'awaiting_exit_lore'`, `canAccessOutpost2` MUST remain `false`, all 3 diorama nodes MUST be lit, and `getNextUnreadBeat('supervisor', progress)` MUST return `'supervisor_outpost2_authorization'`.

### Requirement: Diegetic Transit Lift Block Prompt in Awaiting Exit Lore (S-04)
While `outpost2GateState` is `'awaiting_exit_lore'`, calling `canTravelToHub` for `'hub_foundry'` MUST return `allowed: false` and emit a diegetic transit-block prompt directing Unit K-04 to complete Vesper Kroll's Transit Authorization debrief and final Outpost-04 telemetry seal.

#### Scenario: Interacting with Sector 2 Transit Lift during awaiting_exit_lore returns diegetic block prompt
- **WHEN** `canTravelToHub(state, 'hub_foundry')` is invoked while `outpost2GateState` equals `'awaiting_exit_lore'`
- **THEN** it MUST return `allowed: false` and a non-empty diegetic `reason` instructing Unit K-04 to complete Vesper Kroll's Transit Authorization debrief (`!`) and Outpost-04 telemetry seal.

### Requirement: Mandatory Pre-Exit Lore Unlocks Authorized Open Gate (S-05)
Completing Vesper Kroll's Sector 01 Sign-Off and Transit Authorization beat and the Final Outpost-04 Telemetry Seal MUST transition `outpost2GateState` from `'awaiting_exit_lore'` to `'authorized_open'`, set `canAccessOutpost2` true, emit `nextHubUnlocked` for `'hub_foundry'`, and unlock `'log-sector-06'`.

#### Scenario: Completing Kroll authorization and telemetry seal opens Outpost II transit
- **WHEN** all 3 Sector 1 zones are `'cleared'` and both Kroll's transit authorization beat and the Outpost-04 telemetry seal are completed
- **THEN** `outpost2GateState` MUST become `'authorized_open'`, `canAccessOutpost2` MUST be `true`, `nextHubUnlocked` (`hubId: 'hub_foundry'`) MUST be emitted, `'log-sector-06'` MUST unlock, and `canTravelToHub(state, 'hub_foundry').allowed` MUST be `true`.

### Requirement: Save Schema Persistence and Ink Knot Parity (S-06)
`SaveSchema` MUST persist `SectorProgressState` gate flags, `CodexArchiveState` logs, and `seenBeatIds` with backward-compatible defaults, and every `inkKnot` in `ACT1_OPERATOR_BEATS` MUST match an existing knot in `story/act1.ink` with zero fantasy or early meta-fiction terms.

#### Scenario: Save round-trip preserves gate state and every router beat resolves to an Ink knot
- **WHEN** persisted save payloads are parsed via `parseSaveWithDefaults` and every entry in `ACT1_OPERATOR_BEATS` is checked against compiled `story/act1.ink` knots
- **THEN** gate flags, unlocked logs, and `seenBeatIds` MUST round-trip identically without error, and 100% of `ACT1_OPERATOR_BEATS` `inkKnot` values MUST exist in `story/act1.ink`.
