# Design: Gorgeous Character Sheet and Inventory UI

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../AGENTS.md) (`src/sim/` pure deterministic logic, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity, `1/60 s` fixed step, `60 FPS` budget).
- Applicable skills in `.agents/skills/`:
  - `ui-input-accessibility` (HTML/CSS editorial layout, `>= 12px` floor, WCAG AA contrast, keyboard & gamepad focus traversal)
  - `threejs-webgpu-tsl` (3D K-04 rig viewport using `WebGPURenderer` / `three/tsl` with `?forceWebGL=1` parity)
  - `game-systems` (ECS `Inventory` trait lock state, deterministic `toggle_lock` command, read-only HUD sync)
  - `look-and-lighting` (K-04 Swiss-brutalist palette, cyan/crimson rim restraint, bloom safety)
  - `game-feel` (logarithmic GSAP reveal, immediate close/Escape responsiveness)
  - `performance-budgets` (`60 FPS` / `<= 16.6 ms` frame budget while open, zero tick work when closed)
  - `test-strategy` & `verify-game` (unit math/filter/lock tests, Chromium browser layout/a11y/viewport tests)

## Architecture & File Map

### 1. Simulation (`src/sim/` — zero `three`, zero DOM)
- **`src/sim/items/types.ts` & `src/sim/save.ts`**:
  - Add optional `locked?: boolean` and optional `grantedSkill?: { slot: 1 | 2 | 3 | 4; id: string; name: string; tag: string; summary: string }` fields on `Item`, preserved through Zod save/load schemas with safe defaults for existing saves.
- **`src/sim/actions.ts` & `src/sim/economy/index.ts`**:
  - Add deterministic `{ type: 'toggle_lock'; itemId: number }` command handled in `applyEconomyCommand()`.
  - Guard `scrap`, `sell`, and `drop` so items with `locked === true` are rejected cleanly (`emit(ctx, ..., 'denied')`) without mutating inventory or currencies. Keep `scrap` proximity rules intact for existing rulebook tests.

### 2. HUD View Models & Pure Helpers (`src/game/hud/character/`)
- **`src/game/hud/character/bagLogic.ts`** (new, pure DOM-free):
  - Deterministic bag filtering (`ALL`, `WEAPONS`, `ARMOR`, `MODULES`, `SKILL-GRANTING`) and deterministic sorting (`TIER`, `LEVEL`, `VALUE` with stable `item.id` tie-breaker) over a copy of `HudState.items` without mutating ECS order.
- **`src/game/hud/character/characterMath.ts`**:
  - Extend pure combat profile calculations using `src/sim/sheetNumbers.ts`, `src/sim/systems/rating.ts`, and `src/sim/tuning.ts`:
    - **Offense**: DPS (`expected * attacksPerSec`), Expected Hit, Base Hit, Crit Chance & Mult, Attack Speed, plus human-readable formula strings for hover/focus tooltips.
    - **Survival**: EHP (`hpMax / (1 - armorMitigation)`), Integrity (`hpMax`), Ballistic Armor & Mitigation %, Shield/Energy, and Burn/Poison/Shock resistances.
    - **Mobility**: Move Speed %, Dodge Distance %, Dodge Cooldown %.
    - **Active Survival Passives & Ailment Mastery**: Pure summary rows derived from equipped effects, resistances, and HUD ailment/skill state.
    - **1-2-3-4 Granted Skill Strip**: Pure resolver mapping equipped weapon/gear/modules into 4 ordered preview slots (`[1]`..`[4]`).

### 3. Interactive 3D K-04 Rig Viewport (`src/game/hud/character/rigViewport.ts`)
- Builds a self-contained preview scene using `three/webgpu` (`WebGPURenderer` with `?forceWebGL=1` awareness and clean fallback if WebGL/WebGPU is unavailable in unit DOM mocks) reusing `heroMesh.ts` / `weapons.ts` silhouettes and TSL `MeshPhysicalNodeMaterial`.
- Supports pointer drag-rotate (`azimuth`, `pitch`) plus keyboard (`ArrowLeft`/`ArrowRight` on viewport) and gamepad right-stick orbit when focused.
- Mirrors equipped weapon class, armor tier accents, and active ailment glow (`burn` `#ff6a1a`, `poison` `#76e62e`, `shock` `#7ceeff`, or baseline cyan `#37e6ff`) strictly read-only from `HudState`.
- Runs its render loop ONLY while `dialog.isOpen()` is `true`; stops and releases frame callbacks immediately on `setOpen(false)` to protect the `60 FPS` (`<= 16.6 ms`) budget.

### 4. Three-Column Editorial UI (`src/game/hud/`)
- **`src/game/hud/inventory.ts`**:
  - Replaces the split `GEAR` / `CHARACTER` tab barrier with the unified 3-column grid:
    - **Left Column**: `rigViewport`, 6 magnetic slot buttons (`Weapon`, `Head`, `Chest`, `Gloves`, `Boots`, `Lanyard`) showing tier bar, calibration, and socketed Lens/Cue badges, plus the `1-2-3-4` Granted Skill Preview Strip.
    - **Center Column**: Filter pills (`ALL`, `WEAPONS`, `ARMOR`, `MODULES`, `SKILL-GRANTING`), Sort button (`TIER` / `LEVEL` / `VALUE`), and 40-cell tactical bag grid with 1-click Equip, Compare pin, Scrap (at Prop Table), and Lock actions.
    - **Right Column**: Dual-mode Telemetry & Stat Inspector toggling seamlessly between **D3 Combat Profile** (radial/bar breakdown + `>= 13px` tabular numbers + hover/focus formula popover) and **Side-by-Side Item Comparison Card** (signed green/red deltas, granted skill preview, affix roll bars, `0..15` calibration pips, and context buttons).
- **`src/game/hud/hud.css` & `src/game/hud/character/character.css`**:
  - Editorial `#000000` / `#0a0a0c` surfaces, `1px` hairlines, `Bodoni Moda` headers, `IBM Plex Mono` tabular numerals, strict `font-size >= 12px` everywhere (`>= 13px` in Combat Profile & Comparison), WCAG AA (`>= 4.5:1`) ink/muted contrast, and responsive breakpoints from `1280×720` up to `3840×2160`.
- **`src/engine/gsapUi.ts` & `src/game/hud/dialog.ts`**:
  - Uses logarithmic `expo.out` entrance (`animateDialogReveal`) that never blocks pointer events on the close button or `Escape` key on frame 0, cancels cleanly via `cancelDialogReveal`, and skips playback under `?test=1` or `.reduced-motion`.
  - Full keyboard (Tab / Arrow keys / Escape) and gamepad D-pad/stick focus traversal with A (activate) and B (close/back).

## Data Flow

```text
ECS Inventory + Player + Ailments
  -> hudSync.ts (read-only snapshot per frame) -> HudState
  -> inventory.ts (only when open)
       ├─ Left:   rigViewport (3D WebGPU/TSL read-only) + 6 Magnetic Slots + 1-2-3-4 Skill Strip
       ├─ Center: bagLogic (pure filter/sort) -> 40-Cell Bag Grid -> HudIntents commands
       └─ Right:  characterMath + D3 Combat Profile <──toggle/hover──> Side-by-Side Comparison Card
```
