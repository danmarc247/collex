# Design: Unified Character, Gear, Augmentations & Inventory Sheet

This design complies with [AGENTS.md](../../../../AGENTS.md) and applies the `.agents/skills/` guides: `ui-input-accessibility`, `game-systems`, `threejs-webgpu-tsl`, `performance-budgets`, `test-strategy`, and `verify-game`.

## Architecture Overview

The unified sheet preserves strict one-way frame flow: `src/sim` owns all item, socket, junk, and salvage mutations via deterministic `Command` objects; `src/game/hud` projects read-only `HudState` snapshots into DOM and dispatches `HudIntents.command(...)` requests without ever mutating ECS state directly.

### Affected Systems

- **`src/sim/` (pure TypeScript, no `three` or DOM):**
  - `src/sim/items/types.ts`: Add optional `junk?: boolean` on `Item` (defaults falsy; mutually exclusive with `locked?: boolean`).
  - `src/sim/actions.ts`: Add three deterministic commands to `Command`:
    - `{ type: 'unsocket'; frameId: number; socketSlot: 'lens' | 'cue' }`
    - `{ type: 'toggle_junk'; itemId: number }`
    - `{ type: 'salvage_junk' }`
  - `src/sim/items/inventory.ts` & command processor (`src/sim/systems/`):
    - `unsocket`: Removes the augmentation from `frame.sockets[socketSlot]` and returns it to `inv.items` if `inv.items.length < INVENTORY_CAPACITY` (no-op if bag full or socket empty).
    - `toggle_junk`: Flips `item.junk` on an unequipped bag item; rejected (no-op) if `item.locked === true`. Setting `locked = true` via `toggle_lock` clears `item.junk = false`.
    - `salvage_junk`: Iterates `inv.items` in deterministic order, salvaging every item with `item.junk === true && !item.locked` into Tape & Bolts using existing scrap yield math, and removes them from `inv.items`.
    - `socket`: Allowed from the inline Augmentation Socket Drawer without requiring an open hub Prop Table station, validating that the frame has sockets and the target augmentation matches `'lens' | 'cue'`.
- **`src/engine/`:**
  - No renderer architecture changes. The existing `rigViewport.ts` (WebGPU with `?forceWebGL=1` WebGL 2 fallback and 2D SVG fallback) is mounted inside the Left Column and paused whenever the sheet is closed.
- **`src/game/hud/`:**
  - `src/game/hud/skinTokens.css`: New root stylesheet defining `--skin-*` CSS custom properties for rarity tiers (`--skin-tier-1` .. `--skin-tier-6`), panel chrome (`--skin-bg-panel`, `--skin-bg-elevated`, `--skin-border-hairline`, `--skin-border-active`, `--skin-accent-primary`, `--skin-accent-danger`, `--skin-delta-up`, `--skin-delta-down`), and typography (`--skin-font-display`, `--skin-font-body`, `--skin-font-mono`, `--skin-font-min`). `character.css` and `hud.css` consume these tokens so visual restyling requires zero TypeScript edits.
  - `src/game/hud/character/sheetRegistry.ts`: Extension registry (`SheetExtensionRegistry`) allowing future top-level tabs or side drawers (e.g., Cosmetics, Codex, Loadout Presets) to register `{ id, label, kind: 'tab' | 'drawer', mount(ctx), update(state), dispose() }`. The default primary tab is `CHARACTER & GEAR` (the unified 3-column sheet).
  - `src/game/hud/inventory.ts`: Refactored to render the unified 3-column layout as the primary view:
    - **Left Column (`inv-col-character`)**: Live K-04 `rigViewport` (or 2D SVG fallback), Unit Level + XP ring/bar, **Chassis Profile** badge (reading `state.character.chassisProfileId`, formatted as `VANGUARD BREACHER` / `ARC TECHNICIAN` / `OPTIC MARKSMAN`; never using the word "class"), core attributes (`INTEGRITY`, `STAMINA`, `EXPECTED HIT`, `ARMOR`), and a collapsible **Detailed Stats Drawer** (`<button aria-expanded>` + region) listing DPS, Crit Chance & Multiplier, Armor & Mitigation %, Resistances / Ailment Mitigation, Move Speed %, and Entropy (`state.friction`).
    - **Center Column (`inv-col-paperdoll`)**: 6-slot paperdoll (`weapon` / Weapon, `head` / Head, `chest` / Torso, `gloves` / Offhand-Module, `boots` / Legs, `lanyard` / Utility-Trinket). Each slot cell shows rarity border (`--skin-tier-N`), item icon, item level (`ILV N`), calibration badge, and socket pip indicators (`●` filled / `○` empty for Lens & Cue sockets). Clicking a socketed item opens the inline **Augmentation Socket Drawer** below/beside the paperdoll showing:
      - Mounted Lens & Cue slots with one-click **UNSOCKET** buttons.
      - Compatible unequipped Lenses/Cues from the bag with one-click **SOCKET** buttons.
      - Active affix summary and rule-rewrite effect / synergy bonuses on the selected item.
    - **Right Column (`inv-col-bag`)**:
      - Top toolbar: View toggle (`GRID` / `LIST`), Filter pills (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`), Sort selector (`RARITY`, `POWER`, `SLOT`), and **SALVAGE JUNK** button (showing count of unlocked junk items, disabled when 0).
      - 40-cell bag grid (or compact list rows) with rarity borders, item level, lock/junk badges, click to select and double-click, Enter or Equip to equip (or focus in socket drawer for augmentations), and per-item **JUNK** / **LOCK** quick toggles.
      - **Side-by-Side Comparison Tooltip**: Anchored/floating comparison panel triggered on hover or keyboard focus of any bag item, rendering the hovered item alongside the currently equipped item in the same slot with explicit green (`--skin-delta-up`, `▲ +X`) and red (`--skin-delta-down`, `▼ -X`) stat deltas from `compareStats()` / `deriveModel()`.
      - **Currency Footer**: Persistent bottom bar showing Scrip, Tape & Bolts, and Redactions totals from `state.currencies`.
  - `src/game/hud/character/bagLogic.ts`: Pure, deterministic filter (`ALL | GEAR | AUGMENTATIONS | JUNK`), power-score calculator (`computeItemPower(item)`), and sort (`RARITY | POWER | SLOT`) functions with ascending `item.id` tie-breaking.
  - `src/game/hud/index.ts`: Bind both `KeyI` (`[I]`) and `KeyC` (`[C]`) to `toggleInventory()`, preserving `Escape` to close immediately.
  - `src/game/hud/state.ts`: Extend `CharacterInfo` with `chassisProfileId?: 'vanguard_breacher' | 'arc_technician' | 'optic_marksman'`.

## Key Decisions & Trade-offs

1. **Inline Augmentation Socket Drawer vs. Modal Dialog**: Embedding the socket drawer inline in the Center Column keeps the bag and K-04 rig visible while socketing/unsocketing, avoiding nested modal focus traps and keeping keyboard traversal linear.
2. **Unified Default View + Extension Registry**: Rather than hardcoding two tabs (`GEAR` and `CHARACTER`), merging them into one 3-column primary view eliminates tab-flipping while `sheetRegistry.ts` keeps the tab strip extensible for future panels (Cosmetics, Codex, Loadout Presets). When only the primary tab is registered, the tab strip remains compact or shows the primary tab cleanly; adding an extension automatically activates tab navigation (`role="tablist"` with ArrowLeft/ArrowRight support).
3. **Deterministic Power Score for Bag Sorting**: `computeItemPower(item)` is a pure function of `item.tier`, `item.level`, `item.calibration`, and summed stat weights — no randomness, no wall-clock calls, ensuring reproducible sorting in unit and browser tests.
4. **Lock Precedence Over Junk**: Locked items can never be marked as junk or salvaged by `salvage_junk`, preventing accidental loss of prized gear.
5. **Performance & WebGL 2 Fallback**: The 3D rig viewport remains capped at one render target, pauses completely on sheet close, and falls back to the 2D SVG silhouette when WebGL/WebGPU canvas creation is unavailable, maintaining the 60 FPS / 16.6 ms mid-tier budget under `?forceWebGL=1`.
