# sector1-zone-overview-gating Specification

## ADDED Requirements

### Requirement: Sector 1 Zone Clearance Tracking
The simulation MUST track clearance state (`'uncleared' | 'in_progress' | 'cleared'`) for every Sector 1 combat zone (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) tied directly to `sectorClearance`.

#### Scenario: Sector 1 zones start uncleared
- **WHEN** a new game session is initialized
- **THEN** all Sector 1 combat zones MUST have status `'uncleared'` and boss defeated flags set to false.

#### Scenario: Zone transitions to cleared upon completion
- **WHEN** a zone's map is emptied and its local boss is defeated
- **THEN** its clearance status MUST update to `'cleared'` and its boss defeated flag MUST be true.

### Requirement: Sector 1 Overview Aggregation
The simulation MUST provide `getSector1Overview(state)` returning each zone's label, status, local boss defeated flag, `clearedCount`, `totalCount`, and `remainingZoneIds`.

#### Scenario: Overview reports accurate counts and remaining zones
- **WHEN** `getSector1Overview(state)` is invoked with one zone cleared and two uncleared
- **THEN** `clearedCount` MUST be 1, `totalCount` MUST be 3, and `remainingZoneIds` MUST list the two uncleared zones.

### Requirement: Strict Next-Hub Unlock Gate for Outpost II
Outpost II (`hub_foundry`) MUST remain inaccessible (`canAccessOutpost2 === false`) until ALL Sector 1 zones have status `'cleared'`.

#### Scenario: Travel to Outpost II rejected when zones remain uncleared
- **WHEN** `canTravelToHub(state, 'hub_foundry')` is called while any Sector 1 zone is uncleared
- **THEN** it MUST return allowed false and provide the list of remaining uncleared Sector 1 zone IDs.

### Requirement: Hub Unlock Event and Travel Enablement
Clearing the final Sector 1 zone MUST emit `nextHubUnlocked` (`hubId: 'hub_foundry'`) and enable travel to Outpost II.

#### Scenario: Final zone clearance unlocks Outpost II
- **WHEN** the last uncleared Sector 1 zone is completed
- **THEN** `nextHubUnlocked` event MUST be emitted with `hubId: 'hub_foundry'` and `canTravelToHub(state, 'hub_foundry')` MUST return allowed true.

### Requirement: Swiss-brutalist Sector 1 Zone Checklist HUD
The HUD MUST display a crisp Swiss-brutalist Sector 1 Zone Checklist showing every Sector 1 zone with unmistakable `CLEARED` vs `UNCLEARED` badges, `X / 3 ZONES CLEARED` progress summary, and the Outpost II lock badge.

#### Scenario: HUD renders zone checklist and progress
- **WHEN** the Sector Overview HUD is rendered in the DOM
- **THEN** it MUST display badges for each zone, the progress summary `X / 3 ZONES CLEARED`, and the Outpost II lock status.

### Requirement: Final Map Lock Invariant Predicate
The simulation MUST provide a pure read-only predicate `isFinalSectorUnlocked(completedSectors, requiredSectors)` that remains `false` until all required sectors are cleared.

#### Scenario: Final sector predicate returns false until all required sectors completed
- **WHEN** `isFinalSectorUnlocked` is evaluated with a subset of required sectors
- **THEN** it MUST return `false`, and return `true` only when all required sectors are present in completedSectors.
