# Spec Delta: Subdeck Media and Cyanotype Vault Zones

## ADDED Requirements

### Requirement: Subdeck Media Zone Hazard Simulation
The simulation SHALL advance `subdeck_media` caustic and optical interference hazards deterministically per fixed step (1/60 s), applying optical distortion and radiation ticks to entities within hazard volumes.
#### Scenario: Caustic floor optical interference inflicts rhythmic heat buildup
- **Given** an active simulation in `subdeck_media` zone with seed `42`
- **When** the player steps onto caustic projection floor tile `[5, 12]` for `60` simulation steps
- **Then** optical heat buildup increases deterministically by `15.0` units without calling `Math.random()` or `Date.now()`

### Requirement: Cyanotype Vault Photogram Hazard Simulation
The simulation SHALL manage `cyanotype_vault` Prussian-blue UV photogram sweeps and chemical fog zones, draining stamina and inflicting shadow-lock status on exposed entities.
#### Scenario: UV photogram sweep inflicts shadow-lock status when unshielded
- **Given** an active simulation in `cyanotype_vault` zone with player lacking optical shielding
- **When** the UV sweep beam passes over player position for `30` simulation steps
- **Then** player state transitions to shadow-lock status with movement speed reduced by `50%`

### Requirement: Subdeck Media Enemies and Rare Variants
The simulation SHALL spawn and govern `subdeck_media` standard enemies (`Cellular Scraper`, `Optical Crawler`) and rare elite variant (`Prism Stalker`), utilizing deterministic behavior trees and deterministic loot drops.
#### Scenario: Cellular Scraper executes scan-and-lash attack pattern deterministically
- **Given** a `Cellular Scraper` enemy spawned at distance `4.0` from player in `subdeck_media`
- **When** simulation advances by `120` steps (`2` seconds) with static input
- **Then** the enemy executes lash strike precisely on step `60` dealing structured kinetic damage

### Requirement: Cyanotype Vault Enemies and Mini-Boss
The simulation SHALL spawn `cyanotype_vault` enemies (`Prussian Drone`, `Cyan-Etched Sentinel`) and mini-boss `The Photosensitive Deacon`, enforcing multi-phase photonic barrier mechanics.
#### Scenario: The Photosensitive Deacon cycles photonic shield phases
- **Given** `The Photosensitive Deacon` mini-boss active in `cyanotype_vault` with `1000` HP
- **When** player applies shadow damage during active photogram phase
- **Then** shield absorption efficiency drops to `0%` and boss takes direct unmitigated health damage

### Requirement: Zone Progression and Loot Tables
The simulation SHALL govern zone progression from `corroded_noir` into `subdeck_media` and subsequently `cyanotype_vault`, resolving deterministic loot table drops upon zone completion or elite defeat.
#### Scenario: Zone completion grants transition key and rolls loot table deterministically
- **Given** player defeats all mandatory encounters in `subdeck_media`
- **When** zone transition check executes on fixed step
- **Then** inventory receives `Subdeck Master Key` and a deterministic rare component roll from `subdeck_media` loot table
