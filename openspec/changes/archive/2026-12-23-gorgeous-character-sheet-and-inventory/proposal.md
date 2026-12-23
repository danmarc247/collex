# Proposal: Gorgeous Character Sheet and Inventory UI

> **Withdrawn on 23 December 2026. `ui-unified-character-inventory-sheet` replaced this layout. Its locks, bag filters and hero view are in the game. Leftover ideas (affix roll bars, strip of granted skills) are kept in the Beads epic Collex-go3c.**

## Why

The current inventory dialog (`src/game/hud/inventory.ts`) splits equipment and telemetry across two disconnected tabs (`GEAR` and `CHARACTER`), uses a small 2D SVG stick avatar, lacks bag filtering, sorting, item locking, and 1-2-3-4 granted skill previews, and renders compact labels below `12px`. Players inspecting builds in Collex's Swiss-brutalist hard sci-fi interface need a unified, ultra-readable **3-Column Editorial Character Sheet & Inventory** where live 3D K-04 inspection, 40-cell tactical bag management, D3 combat telemetry, and side-by-side item comparison read effortlessly from `1280×720` to `4K`.

## What Changes

- **3-Column Editorial Shell (`1280×720` to `3840×2160`)**: Unifies `GEAR` and `CHARACTER` into a single high-contrast `#000000` / `#0a0a0c` editorial frame using `Bodoni Moda` display headers, `IBM Plex Mono` tabular numerals, strict `>= 12px` minimum font floor (`>= 13px` on telemetry values), and WCAG AA (`>= 4.5:1`) contrast.
- **Left Column — 3D K-04 Rig Viewport, 6 Magnetic Slots & 1-2-3-4 Skill Strip**:
  - Interactive `three/webgpu` + `three/tsl` 3D K-04 viewport with pointer drag-rotate, live weapon/armor silhouette, and dynamic ailment/accent glow preview (pauses when closed; `?forceWebGL=1` compatible).
  - Flanked by the 6 magnetic equipment slots (`Weapon`, `Head`, `Chest`, `Gloves`, `Boots`, `Lanyard`) with tier bars/shapes, calibration badges, and socketed Lens/Cue badges.
  - Bottom `1-2-3-4` Granted Skill Preview Strip showing active skills granted by equipped gear and modules.
- **Center Column — 40-Cell Tactical Bag Grid**:
  - 40 cells with tier color bars & shapes (Tiers 1–6), `itemIcons.ts` glyphs, calibration and lock indicators.
  - Instant filter pills (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`), deterministic sort cycle (`RARITY`, `POWER`, `SLOT`), and 1-click Equip, Compare, Scrap (Prop Table), and Lock (`toggle_lock`) actions.
- **Right Column — Dual-Mode Telemetry & Stat Inspector**:
  - **(a) D3 Combat Profile**: D3 radial/bar breakdown of Offense (DPS/Hit/Crit), Survival (EHP/Armor/Shield/Resistances), Mobility (Move/Dodge), Active Survival Passives, and Ailment Mastery with `>= 13px` tabular numbers and hover/focus simulation formula tooltips.
  - **(b) Side-by-Side Item Comparison Card**: Seamless toggle on item hover/focus/compare showing signed green/red stat deltas (`▲`/`▼`), granted skill preview, affix roll bars, `0..15` calibration pips, and context actions.
- **GSAP Choreography, Input & Budget**: Logarithmic `expo.out` reveal (`gsapUi.ts`) leaving close and `Escape` responsive on frame 0, full keyboard and gamepad traversal, zero layout overflow, and `60 FPS` (`<= 16.6 ms`) budget while open.

## Capabilities

### New Capabilities
- `character-sheet-and-inventory-ui`: 3-column editorial Character Sheet & Inventory UI, interactive 3D K-04 rig viewport, 40-cell filtered/sorted/lockable bag, dual-mode D3 Combat Profile & Side-by-Side Comparison inspector, and keyboard/gamepad navigation.

### Modified Capabilities
- None (extends `inventory.ts`, `character/`, and `hud.css` while preserving all `item-stats` and `hud-motion` contracts).

## Out of Scope

- Touch/phone layouts (`GAME.md` targets desktop browser).
- Stash/bank multi-tab storage or vendor buy/gamble UI (owned by station panels).
- New `.glb` character/weapon assets or new third-party npm packages (uses existing `three`, `d3-*`, `gsap`, `koota`, `zod`).

## Rules & Dependencies

- Complies with [AGENTS.md](../../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; 3D viewport uses `three/webgpu` and `three/tsl` only and boots cleanly with `?forceWebGL=1`.
- No new packages or external asset sources required.
