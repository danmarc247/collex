# world-combat-text Specification

## Purpose

TBD - created by archiving change world-combat-text. Update Purpose after archive.

## Requirements

### Requirement: Pooled WebGPU sprite architecture
`WorldTextLayer` SHALL pre-allocate a fixed pool of `THREE.Sprite` nodes using `SpriteNodeMaterial` and `512×128` `CanvasTexture` buffers (18 slots on `low` tier, 36 on `mid` and `high` tiers). Spawning text SHALL perform zero GPU resource allocations and recycle the oldest active slot when the pool is full.

#### Scenario: Pool cap by quality tier
- **WHEN** `WorldTextLayer` is constructed with `maxSlots` 18 (`low`) or 36 (`mid`/`high`) and 40 `hit` callouts spawn in one frame
- **THEN** no more than `maxSlots` sprites exist in the layer group and the oldest slot is reused without throwing or growing the pool

#### Scenario: WebGL 2 fallback compatibility
- **WHEN** the game boots with `?forceWebGL=1` and combat events emit
- **THEN** `WorldTextLayer` renders using `SpriteNodeMaterial` without shader compilation errors

### Requirement: Six callout styles and event mapping
The FX controller SHALL spawn 3D callouts for combat hits (`-{amt}` as `hurt`, `CRIT {amt}!` as `crit`, `{amt}` as `hit`), boss neutralization (`SECTOR BOSS NEUTRALIZED` as `boss`), elite kills (`ELITE DOWN` as `event`), static bursts (`STATIC BURST` as `event`), and exit activation (`EXIT PORTAL OPEN` as `event`). Explosions SHALL spawn no callout: their ring and fire show them, and a word would cover the damage numbers.

#### Scenario: Critical hit and boss callouts
- **WHEN** a `hit` event with `crit: true` and `amount: 42` arrives, followed by a boss `death` event
- **THEN** the layer activates a `crit` sprite displaying `CRIT 42!` with `#FF2442` accent border and a `boss` banner displaying `SECTOR BOSS NEUTRALIZED`

#### Scenario: Level change clears active callouts
- **WHEN** a `level` event arrives while 3D callouts are active
- **THEN** all active slots are cleared and their sprites are hidden immediately

### Requirement: Rarity drop banners for Tier 3 and above
`spawnLootDrop` SHALL spawn a `loot` banner only for item tiers 3 through 6 (`Rare`, `Epic`, `Legendary`, `Artifact`) colored with the canonical `TIER_COLORS` ramp (`#3B8CFF`, `#B455FF`, `#FF8A1F`, `#FF2442`). Tiers 1 and 2 SHALL NOT spawn 3D drop banners.

#### Scenario: Rare and higher drops spawn banners
- **WHEN** `drop` events arrive for tier 2 (`Uncommon`) and tier 5 (`Legendary`)
- **THEN** no 3D banner spawns for tier 2, and tier 5 spawns `LEGENDARY DROP` with `#FF8A1F` accent

### Requirement: Logarithmic rise and pop-in motion
Active sprites SHALL rise along a cubic ease-out curve (`1 - (1 - u)^3`), apply gravity (`-1.45 * age^2`, floor clamp `y >= 0.4`) to `hit`, `crit`, and `hurt` styles, overshoot scale on pop-in (`1.36x` for `crit`/`boss`, `1.14x` otherwise), and fade opacity to 0 over the final 30% of lifetime.

#### Scenario: Lifetime expiration
- **WHEN** `update(time)` advances past `born + life` (0.78 s for `hit`, 1.05 s for `crit`, 1.45 s for `event`/`loot`, 1.85 s for `boss`)
- **THEN** the slot becomes inactive and its sprite `visible` becomes `false`

### Requirement: Combat text setting toggle
The `combatText` setting (persisted in storage, default `true`) SHALL control both 2D HUD floating numbers and 3D `WorldTextLayer`. Disabling `combatText` in Settings SHALL immediately hide the 3D group, clear active slots, and ignore subsequent spawns until re-enabled.

#### Scenario: Toggling combatText off and on
- **WHEN** the player unchecks `combatText` in Settings, triggers a combat hit, then re-checks `combatText`
- **THEN** `WorldTextLayer.isEnabled()` becomes `false` with zero visible sprites during the disabled hit, and returns to `true` when re-enabled with the preference persisted across reload
