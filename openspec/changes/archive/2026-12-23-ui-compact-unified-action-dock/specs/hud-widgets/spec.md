# Spec Delta: hud-widgets (Compact Unified Action & 4-Skill Dock)

## ADDED Requirements

### Requirement: Unified Single-Bar Action and 4-Skill Dock
The HUD SHALL render core combat actions (`LMB`, `RMB`, `SPC`), the 4 configurable skill slots (`1`–`4`), Stim (`Q`), and compact inventory/skill-loadout utility buttons (`I`, `K`) inside a single horizontal dock in `zone-bc` with an integrated top vitals rail.

#### Scenario: Core actions and 4 configurable skills share one horizontal row
- **WHEN** the HUD mounts in playing mode
- **THEN** all core action slots, skill slots `0..3`, stim slot, and `[I]`/`[K]` utility buttons render inside one `.action-dock` container in `zone-bc` with total dock height `<= 68px` at standard desktop scale before high-resolution zoom

#### Scenario: Skill slot displays cooldown, energy insufficiency, and empty-slot configurator trigger
- **WHEN** a configurable skill slot has `energyCost` greater than current player energy
- **THEN** the slot sets `data-insufficient-energy="true"` and displays its energy cost badge
- **AND** clicking an empty skill slot invokes the Skill Loadout Configurator intent (`toggleSkillLoadout`)

### Requirement: Deduplicated Stims and Compact Peripheral Chrome
The HUD SHALL render the Stim counter once on the unified dock's `Q` slot (preserving `[data-testid="hud-stims"]`), render currencies in a single horizontal ticker row in `zone-tl`, and apply `data-hud-context="hub" | "combat"` for context-aware idle dimming that is disabled under `high-contrast-telemetry`.

#### Scenario: Single stim counter updates in place
- **WHEN** simulation state updates `stims` count to `4`
- **THEN** exactly one `[data-testid="hud-stims"]` element exists in the HUD and displays `4`

#### Scenario: High-contrast skin disables idle auto-fade
- **WHEN** the active UI skin is `high-contrast-telemetry`
- **THEN** `--ui-hud-idle-opacity` resolves to `1` so no peripheral HUD element dims below full opacity
