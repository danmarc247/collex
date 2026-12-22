# Design: UI Skinning Foundation, Tactical HUD Polish, and Unified In-Game Options

## Applicable Skills & Constraints

- `.agents/skills/ui-input-accessibility/SKILL.md`: HTML/CSS over canvas, Zustand store boundary, semantic form controls, reduced motion, color-not-alone, `@axe-core/playwright` checks.
- `.agents/skills/test-strategy/SKILL.md` & `.agents/skills/verify-game/SKILL.md`: 1:1 scenario-to-test mapping, headless WebGL 2 screenshot verification, `npm run verify`.
- `.agents/skills/look-and-lighting/SKILL.md`: Visual changes to the default HUD require owner sign-off; default `industrial-noir` skin preserves the established clinical monochrome aesthetic.
- All binding rules in [AGENTS.md](../../../../AGENTS.md) apply without exception.

## Architecture & Module Map

### `src/game/hud/` (Primary changes)

1. **`src/game/hud/skinTokens.css`** (new)
   - Imported before `hud.css` in `src/game/hud/index.ts`.
   - Declares semantic token contract on `:root` / `[data-ui-skin="industrial-noir"]` and overrides on `[data-ui-skin="high-contrast-telemetry"]`:
     - **Surfaces:** `--ui-surface-base`, `--ui-surface-panel`, `--ui-surface-elevated`, `--ui-surface-scrim`.
     - **Borders:** `--ui-border-subtle`, `--ui-border-strong`, `--ui-border-focus`.
     - **Typography:** `--ui-font-display`, `--ui-font-body`, `--ui-font-mono`, `--ui-font-min` (`12px`), `--ui-hud-scale` (`0.85`–`1.25`).
     - **Semantic colors:** `--ui-ink`, `--ui-ink-muted`, `--ui-accent-primary`, `--ui-accent-secondary`, `--ui-accent-warn`, `--ui-accent-danger`, rarity tokens (`--ui-rarity-common`, `--ui-rarity-uncommon`, `--ui-rarity-rare`, `--ui-rarity-epic`, `--ui-rarity-legendary`, `--ui-rarity-paradox`), and status tokens (`--ui-status-hp`, `--ui-status-energy`, `--ui-status-xp`, `--ui-status-burn`, `--ui-status-poison`, `--ui-status-shock`).
     - **Spacing, radii, motion:** `--ui-space-unit`, `--ui-space-gap`, `--ui-space-pad`, `--ui-radius-none`, `--ui-radius-sm`, `--ui-radius-md`, `--ui-motion-fast`, `--ui-motion-normal`, `--ui-motion-slow`.
   - `.reduced-motion` and `@media (prefers-reduced-motion: reduce)` collapse all `--ui-motion-*` durations to `0ms`.
   - Legacy aliases inside `.hud` (`--night`, `--glass`, `--border-neon`, `--ink`, `--muted`, `--cyan`, `--amber`, `--crimson`, `--hud-scale`) map directly to `--ui-*` tokens so all existing HUD panels respond immediately to skin swaps.
   - `high-contrast-telemetry` raises border contrast, foreground ink luminance (`>= 7:1` WCAG AAA text contrast on solid `#000000` surfaces), and thicker focus rings (`3px`).

2. **`src/game/hud/skinRegistry.ts`** (new)
   - Exports `UiSkinId` (`'industrial-noir' | 'high-contrast-telemetry' | (string & {})`), `UiSkinDefinition` (`id`, `label`, `description`, optional `tokens?: Record<string, string>` for runtime custom themes), and registry API:
     - `DEFAULT_UI_SKIN = 'industrial-noir'`
     - `registerSkin(def: UiSkinDefinition): () => void` (supports future custom themes; injects CSS custom property overrides on `:root` when active and cleans up on unregister)
     - `listSkins(): readonly UiSkinDefinition[]`
     - `resolveSkinId(id: string | null | undefined): string` (falls back to `DEFAULT_UI_SKIN` for unknown ids)
     - `applySkin(id: string, doc?: Document): string` (sets `doc.documentElement.dataset.uiSkin = resolvedId`, applies/clears custom token overrides, and returns the applied id; SSR/Node safe).

3. **`src/game/hud/slotRegistry.ts` & `src/game/hud/index.ts`** (wired & expanded)
   - `createHud` instantiates `createHudSlotRegistry<HudState>(zones)` covering `tl`, `tc`, `tr`, `bl`, `bc`, `br`, and `overlay`, exposing `registerWidget(widget)` and `listWidgets()` on the returned `Hud` interface.
   - Tactical HUD anchor layout:
     - `bc` (bottom-center tactical cluster): compact player HP + Energy + XP strip (`createBars` refactored/styled to fit cleanly above `skillBar` and `hotbar`), keeping vitals and cooldowns in one central focal band.
     - `tl` (top-left): Zone & Objective (`place`, `sectorClearance` summary, `currencies`, `streak`).
     - `tr` (top-right): Minimap safe zone (`minimap` with CSS variable `--ui-minimap-opacity`), dev FPS, and `provingReadout`.
     - `tc` (top-center): Boss Bar (`bossHud`) and `prologueBanner`.
     - `bl` (bottom-left): Active Buff/Ailment chips (`statusChips`), `stims`, and `meters` (compliance/friction).
   - Responsive scaling & compact mode:
     - `el.style.setProperty('--hud-scale', String(clampedScale))` with `clampedScale ∈ [0.85, 1.25]`.
     - `el.dataset.hudCompact = s.settings.compactHud ? 'true' : 'false'`. Compact mode tightens zone padding/gaps, hides the secondary bottom controls hint strip, and caps zone widths so no two zones overlap at `1280×720` or `960×540`.

4. **`src/game/hud/settings.ts`, `src/game/hud/state.ts`, `src/game/hud/strings.ts`, `src/game/hud/menus.ts`** (upgraded)
   - Extend `Settings` in `src/game/hud/state.ts` (and `isHudState` guard in `src/game/contracts/index.ts`) with backward-compatible defaults:
     - `uiSkin: string` (default `'industrial-noir'`)
     - `hudScale: number` (`0.85..1.25`, default `1`, synced with `textScale` for backward compatibility)
     - `compactHud: boolean` (default `false`)
     - `minimapOpacity: number` (`0.2..1.0`, default `0.95`)
     - `autoPickupScrip: boolean` (default `true`)
     - `music: number` (`0..1`, default `0.7`)
     - `muted: boolean` (default `false`)
     - `keybinds?: Partial<Bindings>` (optional overrides merged over `DEFAULT_BINDINGS`)
   - Upgrade `createSettings` into a tabbed dialog (`role="tablist"`, `role="tab"`, `role="tabpanel"`, Left/Right arrow navigation) with an extensible `registerOptionsTab(tab: OptionsTabDefinition)` registry so future subsystems can add tabs without editing `settings.ts`:
     - **Display & Skin**: Quality tier, UI Scale (`85%`–`125%`), UI Skin selector (live-populated from `listSkins()`), Compact HUD toggle, Reduced Motion toggle.
     - **Gameplay**: Enemy Nameplates toggle, Damage Numbers (`combatText`) toggle, Minimap Overlay Opacity slider (`20%`–`100%`), Auto-pickup Scrip toggle, Subtitles toggle.
     - **Audio**: Master, SFX (`effects`), Ambience, Music sliders (`0%`–`100%`) + Mute toggle (muting silences output while preserving slider values).
     - **Controls**: Interactive table of `ActionName` bindings from `DEFAULT_BINDINGS` merged with `settings.keybinds`. Clicking a binding enters capture mode (`Press any key…`, `Escape` cancels), detects/swaps duplicate bindings deterministically, and includes a `Reset Defaults` button.

### `src/game/` & `src/engine/` (Persistence & Live Application)

- **`src/game/storage.ts`**:
  - Persist options synchronously to `localStorage` under `collex.uiOptions.v1` (with SSR/Node/private-mode `try/catch` guard and Zod validation) and mirror to `idb-keyval` (`collex.settings.v1`) for backward compatibility with existing saves.
  - On boot, load `localStorage` first so `uiSkin`, `hudScale`, `compactHud`, and `reducedMotion` apply before the first rendered frame (zero flash of unstyled/wrong skin).
- **`src/game/game.ts`**:
  - Apply `settings.muted`, `settings.music`, `settings.autoPickupScrip`, and `settings.keybinds` live when `intents.settings(patch)` fires:
    - Audio mixer applies effective gain `muted ? 0 : master * channel`.
    - `musicPlayer.setVolume(muted ? 0 : master * music)`.
    - `input.setBindings(mergedBindings)` updates live keybinds without reload.
- **`src/engine/input.ts`**:
  - Add `setBindings(next: Bindings): void` and `getBindings(): Bindings` on the input controller so rebinds take effect on the very next frame.
- **`src/sim/`**:
  - `autoPickupScrip` is passed as a boolean flag in player input/config when resolving scrip pickup radius/auto-collect; `src/sim` remains 100% DOM-free and deterministic.

## Trade-offs & Decisions

- **`localStorage` primary + `idb-keyval` mirror:** `localStorage` is synchronous, allowing `applySkin(...)` before first paint with zero theme flicker and matching the requirement for clean `localStorage` persistence; mirroring to `idb-keyval` keeps existing `storage.ts` tests and legacy saves intact.
- **CSS token aliasing over big-bang CSS rewrite:** Mapping `.hud` legacy variables (`--night`, `--cyan`, etc.) to `--ui-*` tokens guarantees every existing panel (inventory, stash, bounty board, telemetry wall, minimap) immediately supports skinning while new/updated CSS uses `--ui-*` directly.
- **Extending existing `slotRegistry.ts`:** Reusing the already-tested `createHudSlotRegistry` avoids duplicate widget-mounting abstractions and gives extensions deterministic ordering and disposal.
