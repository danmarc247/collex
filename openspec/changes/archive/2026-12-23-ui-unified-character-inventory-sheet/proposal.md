# Proposal: Unified Character, Gear, Augmentations & Inventory Sheet

## Why

The current inventory dialog (`src/game/hud/inventory.ts`) splits equipment management (`GEAR` tab) and character progression (`CHARACTER` tab) across separate views, requires visiting a hub Prop Table to socket Optic Lenses or Cue Cores, lacks junk tagging / quick-salvage, and hardcodes visual tokens across `hud.css` and `character.css`. Players need a single, scannable, three-column ARPG Character & Inventory Sheet (`[I]` / `[C]`) that merges Unit K-04's rig and stats, paperdoll gear and inline augmentation socketing, and a filterable/sortable bag with side-by-side comparison — built on skinnable CSS tokens and an extensible tab/drawer registry.

## What Changes

- **Unified 3-Column Sheet (`[I]` / `[C]`)**: Merges Character View and Inventory into one responsive 3-column dialog:
  - **Left Column (Character & Stats)**: Live K-04 3D rig preview (with 2D SVG fallback), Unit Level & XP progress, Chassis Profile badge (e.g., `VANGUARD BREACHER`, `ARC TECHNICIAN`, `OPTIC MARKSMAN`), core attributes, and a collapsible **Detailed Stats Drawer** (DPS, Crit, Armor, Resistances, Move Speed, Entropy).
  - **Center Column (Equipped Gear & Augmentations)**: 6-slot paperdoll (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`) with rarity borders, item level, and socket pip indicators. Clicking a socketed slot opens an inline **Augmentation Socket Drawer** to inspect, socket, or unsocket Optic Lenses and Cue Cores and view active affix/effect bonuses.
  - **Right Column (Expandable Bag Inventory)**: Grid/list toggleable 40-cell bag with **Filter** (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`) and **Sort** (`RARITY`, `POWER`, `SLOT`) controls, **Side-by-Side Comparison Tooltip** (green/red stat deltas vs. currently equipped item), single-click selection and double-click, Enter or Equip to equip, mark-as-junk + quick-salvage (respecting item locks), and a Scrip / Tape & Bolts / Redactions currency footer.
- **Pure-Sim Commands (`src/sim/`)**: Adds deterministic `unsocket`, `toggle_junk`, and `salvage_junk` commands to `src/sim/actions.ts` and `src/sim/items/`, preserving fixed-step determinism and lock protection.
- **Skinnable & Expandable Architecture**: Introduces `src/game/hud/skinTokens.css` for all rarity borders, panel chrome, and typography variables, plus `src/game/hud/character/sheetRegistry.ts` so future tabs/drawers (Cosmetics, Codex, Loadout Presets) plug in without editing core sheet logic.

## Out of Scope

- New 3D models, textures, audio assets, or third-party npm packages (zero new packages or asset sources).
- Implementing Cosmetics, Codex, or Loadout Presets tab content (only the extension registry contract is built here).
- Touch/mobile phone layouts (out of scope per `GAME.md`).
- Breaking any rule in `AGENTS.md` (all rules are upheld).

## Capabilities

### New Capabilities
- `ui-unified-character-inventory-sheet`: Unified 3-column character, paperdoll gear, inline augmentation socket drawer, filterable/sortable bag with side-by-side comparison and quick-salvage, skinnable CSS token layer, and extension registry.

### Modified Capabilities
- None (replaces the split `GEAR`/`CHARACTER` inventory presentation while preserving existing ECS state and test hooks).

## Impact

- `src/sim/actions.ts`, `src/sim/items/types.ts`, `src/sim/items/inventory.ts`, `src/sim/systems/`: Deterministic `unsocket`, `toggle_junk`, and `salvage_junk` command handling and optional `junk?: boolean` item flag.
- `src/game/hud/skinTokens.css`: Centralized CSS custom properties for rarity borders, panel chrome, and typography.
- `src/game/hud/inventory.ts`, `src/game/hud/index.ts`, `src/game/hud/state.ts`, `src/game/hud/itemview.ts`, `src/game/hud/itemActions.ts`, `src/game/hud/character/`: Unified 3-column sheet layout, `[I]`/`[C]` hotkeys, Detailed Stats Drawer, inline Augmentation Socket Drawer, updated `bagLogic.ts`, and `sheetRegistry.ts`.
