# sector-module-lifecycle Specification

## Purpose

One contract that every Sector module fulfils for travel, progress, saves and loading.

## Requirements

### Requirement: Consistent sector ownership
Built-in manifests, hubs and zone ownership SHALL derive from one catalog with validated identifiers.

#### Scenario: Consistent sector ownership
- **WHEN** all five sectors register and a duplicate zone is proposed
- **THEN** all hubs, 15 zones and the finale resolve consistently and invalid registration leaves the catalog unchanged

### Requirement: Uniform sector travel
Each sector SHALL supply its deployment, progression, gate, checkpoint and extraction operations through the same contract.

#### Scenario: Uniform sector travel
- **WHEN** a player travels through each sector, attempts locked travel and resumes a checkpoint
- **THEN** the original locks, floors, boss rewards, lore conditions and finale rules are preserved

### Requirement: Compatible save conversion
Legacy fields SHALL be converted at the save boundary with no loss of current or unknown sector records.

#### Scenario: Compatible save conversion
- **WHEN** legacy, mixed and current saves round trip through two isolated worlds
- **THEN** progress, gate permissions, transient data and checkpoints match expected fixtures without cross-world state

### Requirement: Playable test extension
An additional sector SHALL run through public registration without changes to shared travel dispatch.

#### Scenario: Playable test extension
- **WHEN** a test-only sixth sector is registered, entered, fought, extracted, saved and restored
- **THEN** its boss, reward and next gate remain correct after reload and the fixture is absent from production

### Requirement: Production loading isolation
Production SHALL defer inactive sector implementations and keep boot, title and the two preloaded places together under 25 MB. Each zone or outpost SHOULD stay below 10 MB and SHALL stay below 12 MB including higher-resolution textures.

#### Scenario: Production loading isolation
- **WHEN** a production build starts and moves between sectors with an interrupted preload
- **THEN** emitted import graphs and measured requests confirm deferred loading, no stale activation and the download limits
