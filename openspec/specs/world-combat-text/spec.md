# world-combat-text Specification

## Purpose

Show damage numbers, ailment names, event banners and rare drops as pooled labels in the world, and let the player turn them off.

## Requirements

### Requirement: Pooled labels in one draw

`WorldTextLayer` SHALL hold a fixed pool of labels (18 slots on the `low` tier, 36 on every other tier) that share one instanced `SpriteNodeMaterial` sprite and one texture array of 512 x 128 layers. Showing a label SHALL create no GPU resource; a full pool SHALL recycle the oldest slot, and equal labels SHALL share a layer.

#### Scenario: Pool cap by quality tier

- **WHEN** the layer is built with 18 or 36 slots and 40 `hit` labels spawn in one frame
- **THEN** no more labels than slots are shown and the pool does not grow

#### Scenario: WebGL 2 fallback compatibility

- **WHEN** the game boots with `?forceWebGL=1` and combat events arrive
- **THEN** the labels are drawn without shader errors

### Requirement: Damage numbers
With combat text enabled, damage SHALL appear once in world space, rounded to at least one, with distinct critical and player hits. A burst within pool capacity SHALL appear over at most three rendered frames. Level changes and disabling text SHALL discard pending hits.

#### Scenario: Crit number
- **WHEN** an enemy takes 21.4 damage from a crit
- **THEN** one world label reads "CRIT 21!" without a HUD copy

#### Scenario: Cap
- **WHEN** a full pool of hits arrives together
- **THEN** damage labels appear in three batches and clearing the layer cancels any remaining batches

### Requirement: Callout styles and event mapping
The FX controller SHALL spawn 3D callouts for combat hits (`-{amt}` as `hurt`, `CRIT {amt}!` as `crit`, `{amt}` as `hit`), boss neutralization (`SECTOR BOSS NEUTRALIZED` as `boss`), elite kills (`ELITE DOWN` as `event`), static bursts (`STATIC BURST` as `event`), exit activation (`EXIT PORTAL OPEN` as `event`) and an ailment that takes hold on an enemy (its name in capitals as `ailment`). Explosions SHALL spawn no callout: their ring and fire show them, and a word would cover the damage numbers.

#### Scenario: Critical hit and boss callouts
- **WHEN** a `hit` event with `crit: true` and `amount: 42` arrives, followed by a boss `death` event
- **THEN** the layer shows a `crit` label reading `CRIT 42!` with `#FF2442` accent border and a `boss` banner displaying `SECTOR BOSS NEUTRALIZED`

#### Scenario: Level change clears active callouts
- **WHEN** a `level` event arrives while 3D callouts are active
- **THEN** all active slots are cleared and their labels are hidden immediately

### Requirement: Rarity drop banners for Tier 3 and above
`spawnLootDrop` SHALL spawn a `loot` banner only for item tiers 3 through 6 (`Rare`, `Epic`, `Legendary`, `Artifact`) coloured with the tier colours of `item-stats`. Tiers 1 and 2 SHALL NOT spawn 3D drop banners.

#### Scenario: Rare and higher drops spawn banners
- **WHEN** `drop` events arrive for tier 2 (`Uncommon`) and tier 5 (`Legendary`)
- **THEN** no 3D banner spawns for tier 2, and tier 5 spawns `LEGENDARY DROP` with `#FF8A1F` accent

### Requirement: Logarithmic rise and pop-in motion
Active labels SHALL rise along a cubic ease-out curve (`1 - (1 - u)^3`), apply gravity (`-1.45 * age^2`, floor clamp `y >= 0.4`) to `hit`, `crit`, and `hurt` styles, overshoot scale on pop-in (`1.36x` for `crit`/`boss`, `1.14x` otherwise), and fade opacity to 0 over the final 30% of lifetime.

#### Scenario: Lifetime expiration
- **WHEN** `update(time)` advances past `born + life` (0.78 s for `hit`, 0.9 s for `ailment`, 1.05 s for `crit`, 1.45 s for `event`/`loot`, 1.85 s for `boss`)
- **THEN** the slot becomes inactive and its label is no longer drawn

### Requirement: Combat text setting toggle
The `combatText` setting (persisted in storage, default `true`) SHALL control both 2D HUD floating numbers and 3D `WorldTextLayer`. Disabling `combatText` in Settings SHALL immediately hide the 3D group, clear active slots, and ignore subsequent spawns until re-enabled.

#### Scenario: Toggling combatText off and on
- **WHEN** the player unchecks `combatText` in Settings, triggers a combat hit, then re-checks `combatText`
- **THEN** `WorldTextLayer.isEnabled()` becomes `false` with no visible label during the disabled hit, and returns to `true` when re-enabled with the preference persisted across reload
