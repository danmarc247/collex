# Specs: endless-stacks

## Purpose

Defines historical deterministic depth scaling, sector mutators, best-depth telemetry, and Tier 6 Paradox drop-curve contracts for stacked deep-sector runs.

## Requirements

### Requirement: Endless Depth Progression and Scaling
The endless stacks mode SHALL advance depth monotonically (`depth >= 1`) in discrete steps, applying deterministic difficulty scaling based solely on the run seed and depth index without calling `Math.random()`.

#### Scenario: Advancing depth scales enemy health and damage deterministically
- **Given** an endless run initialized with seed `42` at depth `1`
- **When** the player clears the sector and advances to depth `2`
- **Then** enemy health multipliers and damage scaling increase according to depth formula and yield identical numbers across runs with seed `42`

### Requirement: Endless Sector Mutators
Each endless depth sector SHALL roll a deterministic set of active sector mutators (e.g., High-Voltage Wet, Thermal Overpressure, Double Elite Packs, Redacted Fog) affecting simulation rules.

#### Scenario: High-Voltage Wet mutator increases electrical buildup
- **Given** an active sector with the High-Voltage Wet mutator
- **When** the player takes electrical damage or enters conductive fluid
- **Then** shock buildup rate increases by a deterministic factor defined in the mutator config

### Requirement: Endless Best Depth Telemetry
The game session and meta store SHALL track, update, and persist `bestDepth` telemetry whenever an endless run achieves a new maximum depth.

#### Scenario: Achieving a higher depth updates bestDepth telemetry
- **Given** an existing save file with `bestDepth: 5`
- **When** the player reaches depth `8` before run termination
- **Then** the meta store updates `bestDepth` to `8` and persists it correctly

### Requirement: Tier 6 Unredacted Paradox Drop Curves
Endless depth clears at depth thresholds SHALL use Tier 6 Unredacted Paradox drop curves to determine loot and reward rarity distributions. Depth SHALL NOT unlock a tier: Tier 6 needs character level 25 at any depth.

#### Scenario: Reaching high depth triggers Tier 6 Paradox drop generation
- **Given** a character of level 25 or higher in an endless run reaching depth `10`
- **When** the sector rewards are rolled
- **Then** drop curves use Tier 6 Unredacted Paradox probabilities to generate high-tier rewards deterministically
