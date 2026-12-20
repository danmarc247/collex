# Specification: UI Skinning Foundation, Tactical HUD Polish, and Unified In-Game Options

## ADDED Requirements

### Requirement: Semantic UI Skin Token Contract
The HUD SHALL define a CSS custom-property token contract in `src/game/hud/skinTokens.css` covering surface layers, borders, typography, accent/rarity/status colors, spacing, radii, and motion durations, with reduced-motion collapsing all motion durations to `0ms`.

#### Scenario: S-01 Default and high-contrast skins expose complete CSS tokens
- **WHEN** the HUD mounts with `industrial-noir` (default) and switches to `high-contrast-telemetry`
- **THEN** `document.documentElement.dataset.uiSkin` reflects the active skin id, all required `--ui-*` tokens resolve to non-empty computed values, and `high-contrast-telemetry` overrides surface/border/focus tokens with higher-contrast values while `.reduced-motion` sets `--ui-motion-fast`, `--ui-motion-normal`, and `--ui-motion-slow` to `0ms`

### Requirement: Runtime Skin Registry and Custom Theme Support
The runtime `src/game/hud/skinRegistry.ts` SHALL support built-in named skins (`industrial-noir`, `high-contrast-telemetry`) and runtime registration of custom skins via `registerSkin`, falling back safely to `industrial-noir` for unknown or invalid skin identifiers.

#### Scenario: S-02 Registering, applying, and falling back on skins at runtime
- **WHEN** a custom skin is registered via `registerSkin`, applied via `applySkin`, and subsequently an unknown skin id is passed to `applySkin`
- **THEN** `listSkins()` includes the built-in and custom skins, applying the custom skin sets `document.documentElement.dataset.uiSkin` and injects its custom CSS properties, and applying an unknown id safely falls back to `industrial-noir` without throwing

### Requirement: Expandable HUD Slot and Options Tab Extension Registry
The HUD SHALL expose a typed Panel/Slot Extension Registry (built on `src/game/hud/slotRegistry.ts`) and an Options Tab Extension Registry so third-party or future feature widgets and options tabs mount, update, and dispose cleanly without editing core HUD files.

#### Scenario: S-03 External widget and options tab register and dispose cleanly
- **WHEN** an external feature registers a custom HUD widget into a zone slot (`tl`, `tc`, `tr`, `bl`, `bc`, `br`, or `overlay`) and registers a custom Options tab
- **THEN** the widget mounts in deterministic order, receives `HudState` updates on store changes, the custom Options tab appears and activates in the Options dialog, and calling their returned unregister/dispose callbacks removes them cleanly from the DOM

### Requirement: Non-Overlapping Tactical HUD Anchor Zones and Compact Mode
The in-game HUD SHALL anchor its elements into five non-overlapping tactical zones (`bc` HP/Energy/Skill Bar/XP cluster, `tl` Zone & Objective, `tr` Minimap safe zone, `tc` Boss Bar, `bl` Active Buff/Ailment chips), support responsive scaling from `85%` to `125%`, and provide a compact mode (`data-hud-compact="true"`).

#### Scenario: S-04 Tactical HUD zones do not overlap across scale and compact mode
- **WHEN** the HUD renders in `playing` flow with active vitals, skill bar, boss bar, status chips, zone header, and minimap at scales `0.85`, `1.0`, and `1.25` and with `compactHud` toggled on/off at standard desktop (`1280x720`) and compact (`960x540`) viewports
- **THEN** `--hud-scale` clamps to `[0.85, 1.25]`, `data-hud-compact` matches `settings.compactHud`, and bounding boxes of the five tactical zones (`tl`, `tc`, `tr`, `bl`, `bc`) have zero pairwise intersection

### Requirement: Unified Tabbed In-Game Options Menu
Pressing `[ESC]` and opening Options SHALL present a keyboard-accessible tabbed dialog (`role="tablist"` / `role="tab"` / `role="tabpanel"`) with four tabs: **Display & Skin** (Quality tier, UI Scale, UI Skin selector, Compact HUD, Reduced Motion), **Gameplay** (Enemy Nameplates, Damage Numbers, Minimap Overlay Opacity, Auto-pickup Scrip, Subtitles), **Audio** (Master, SFX, Ambience, Music sliders + Mute), and **Controls** (keybind summary with interactive rebind and Reset Defaults).

#### Scenario: S-05 Tabbed Options navigation and Display & Skin live updates
- **WHEN** the player opens Options from the pause menu, switches across Display & Skin, Gameplay, Audio, and Controls tabs via click or keyboard arrows, and changes Quality tier, UI Scale, UI Skin, Compact HUD, and Reduced Motion
- **THEN** only the active tabpanel is visible, ARIA `aria-selected` updates accurately, and every Display & Skin change applies live to the DOM and HUD store without reloading the page

#### Scenario: S-06 Gameplay and Audio options apply live including Mute and Minimap Opacity
- **WHEN** the player toggles Enemy Nameplates, Damage Numbers, Auto-pickup Scrip, and Audio Mute, and adjusts Minimap Opacity and Master/SFX/Ambience/Music sliders
- **THEN** the HUD store updates immediately, minimap opacity reflects the slider value via CSS custom property, enemy nameplates and combat text honor their toggles, and toggling Mute silences effective audio gains without overwriting saved slider levels

#### Scenario: S-07 Controls tab rebinds keys live and supports Reset Defaults
- **WHEN** the player opens the Controls tab, clicks an action's bind button, presses a new key (or `Escape` to cancel), and later clicks Reset Defaults
- **THEN** pressing a new key updates the active input bindings live without reload (resolving conflicts cleanly), pressing `Escape` cancels capture without closing the Options menu, and Reset Defaults restores `DEFAULT_BINDINGS`

### Requirement: Resilient Options Persistence in localStorage
All Options values SHALL persist in `localStorage` under a versioned key (`collex.uiOptions.v1`), validate via Zod on load, survive page reload without skin flicker, and fall back gracefully to `DEFAULT_SETTINGS` when storage is unavailable or corrupted.

#### Scenario: S-08 Options persist across reload and recover from corrupt localStorage
- **WHEN** options (skin, scale, compact mode, gameplay toggles, audio volumes/mute, and custom keybinds) are modified and saved to `localStorage`, then reloaded in a fresh session—and separately when `collex.uiOptions.v1` contains malformed JSON
- **THEN** valid saved options restore identically before the first rendered frame, and malformed payloads safely fall back to `DEFAULT_SETTINGS` with `industrial-noir` skin without throwing
