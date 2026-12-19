# Capability: Vanguard Breacher

## ADDED Requirements

### Requirement: Rig Specialization Initialization and Stats
The simulation SHALL initialize Unit K-04 with Vanguard Breacher specialization stats: `armorRating: 150`, `staggerResilience: 1.25`, `moveSpeedMultiplier: 0.85`, and a dedicated `shockwaveEnergy` pool capped at `100`.

#### Scenario: Vanguard Breacher initializes with heavy plating stats
- **GIVEN** a new simulation run with `seed = 42` and Vanguard Breacher selected
- **WHEN** the player entity is spawned and inspected in `snapshot()`
- **THEN** `snapshot().player.class` is `'vanguard-breacher'`
- **AND** `snapshot().player.stats.armorRating` is `150`
- **AND** `snapshot().player.stats.staggerResilience` is `1.25`

### Requirement: Shockwave Ground-Slam Active Skill
Activating the `shockwaveSlam` skill when `shockwaveEnergy >= 50` SHALL consume `50` energy, trigger a 6-second cooldown, apply kinetic damage to enemies within 6 meters, and inflict stagger states.

#### Scenario: Ground-slam consumes energy and staggers nearby enemies
- **GIVEN** the player has `100` shockwave energy and an enemy within 3 meters
- **WHEN** the player triggers `shockwaveSlam` action and `step()` runs
- **THEN** `snapshot().player.shockwaveEnergy` is `50`
- **AND** `snapshot().player.cooldowns.shockwaveSlam` is `360` steps
- **AND** the enemy entity's stagger gauge increases by `100`
- **AND** `sim.events` contains a `shockwaveSlam` event

### Requirement: Visual Shoulder Plates and Visor Trim
The rendering engine SHALL attach heavy shoulder plating geometry and orange hazard visor trim to K-04's mesh when Vanguard Breacher is active.

#### Scenario: Hero mesh renders Vanguard shoulder plates and visor trim
- **GIVEN** the game is booted with Vanguard Breacher specialization
- **WHEN** `window.__game.snapshot()` or mesh inspection runs
- **THEN** hero mesh hierarchical children include `VanguardShoulderPadL`, `VanguardShoulderPadR`, and `VisorHazardTrim`
- **AND** material emissive properties match hazard orange
