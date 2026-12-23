# Design: Slick Animated HUD and UX Overhaul

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md) (`src/sim` never imports `three` or DOM, HTML/CSS HUD only, `?test=1` skips animation and keeps `snapshot()` deterministic, architecture boundary tests in `tests/unit/architecture/boundaries.test.ts` restrict `xstate` to `overlayMachine.ts`/`flow.ts`, `gsap` to `gsapUi.ts`, and `motion` to `motion.ts`).
- Applicable skills in `.agents/skills/`:
  - `ui-input-accessibility` (12px font floor, WCAG AA contrast, `<kbd>` affordances, focus trapping, ARIA live regions)
  - `game-feel` (logarithmic `expo.out` responsiveness, tactile press states, denial feedback)
  - `performance-budgets` (zero per-frame DOM allocations, GPU-composited transforms/clip-path only)
  - `test-strategy` & `verify-game` (unit + Chromium browser verification under `?test=1` and normal mode)

## Architecture & File Map

### 1. Unified XState v5 Modal & Focus Coordinator (`src/game/hud/`)
- **`src/game/hud/overlayMachine.ts`**:
  - Expand `OverlayState` to `'none' | 'inventory' | 'station' | 'localMap' | 'worldMap' | 'settings' | 'conversation' | 'debug'`, storing `{ returnFocusEl, openedFrom }` context as needed and exposing pure transitions (`OPEN`, `TOGGLE`, `DISMISS`, `BACKDROP_CLICK`, `ESCAPE`, `FLOW_LEFT_PLAY`).
  - Enforce one mutual-exclusion stack: opening any modal replaces or closes the active overlay (or allows `settings` / `debug` to cleanly return/dismiss via `ESCAPE` without leaving orphaned DOM `[hidden=false]` dialogs).
- **`src/game/hud/dialog.ts`**:
  - Mount a shared `.dlg-backdrop` element behind active modal dialogs (or coordinate via `.hud[data-overlay]`) that routes pointer clicks outside the dialog surface to `onBackdropDismiss()`, replacing `conversation.ts`'s bespoke `document` click listener.
  - Keep `trapTab`, `ArrowUp`/`ArrowDown` traversal, and `returnTo` focus restoration consistent for every dialog including `conversation`, `localMap`, `stationPanel`, `worldMap`, `settings`, `inventory`, and `debugAtlas`.
- **`src/game/hud/index.ts`**:
  - Remove parallel boolean/imperative overlay branches (`minimap.isExpanded()`, `worldMap.isOpen()`, `debugAtlas.isOpen()`, `conversation.isOpen()`, `station` checks) from `onKeyDown` and `capturesInput()`; drive every overlay visibility state, `Escape` dismissal, and `capturesInput()` directly from `overlayMachine` + `flow`.
  - Expose deterministic overlay state inspection via existing `window.__game.snapshot()` / HUD `data-overlay` attribute for tests.

### 2. Cohesive Motion Language (`src/engine/gsapUi.ts`, `src/engine/motion.ts`)
- **`src/engine/gsapUi.ts`** (sole `gsap` adapter):
  - Standardize `animateDialogReveal` and `animateConversationLines` to fast logarithmic `expo.out` reveals (`160–240 ms`), killing prior tweens on target reuse via `killTweens` and clearing inline properties on close/cancel.
  - Refusals shake through `src/engine/denialShake.ts` and `refuse()` in `ui.ts` (`±4 px` dampened horizontal pulse, `160 ms` `power3.out`, snapping cleanly in reduced-motion/`?test=1`).
- **`src/engine/motion.ts`** (sole `motion` adapter):
  - Tune `animatePanelIn` to `0.18 s` (`180 ms`) `LOG_EASE` (`[0.16, 1, 0.3, 1]`).
  - Add `rollCounter(el, from, to, format, duration = 0.22)` backed by `animateScalar`, cancelling prior active roll-ups per element in a `WeakMap` and snapping immediately to `format(to)` when `isReducedMotion(el)` is true.
- **Consumer Wiring (`src/game/hud/`)**:
  - `ui.ts`: When an `aria-disabled="true"` button is activated, call `refuse(b, sound)` + `b.classList.add('is-denied')` pulse alongside `intents.uiSound('deny')`.
  - `hotbar.ts`, `stations/*.ts`, `inventory.ts`: Route unaffordable/empty-stim clicks (`stims <= 0`, insufficient Scrip/Tape/Redactions) through the same visual + audio denial feedback and display `<kbd>` keycaps on primary actions (`[Q]`, `[I]`, `[M]`, `[N]`, `[ESC]`, `[1–4]`).
  - `bars.ts`, `currencies.ts`, `character/xpRing.ts` (or `characterScreen.ts`): Apply `rollCounter` for HP, Scrip/Tape/Redactions, XP, Compliance, and Friction displays without ever writing back to ECS state.

### 3. Ergonomics, 12px Floor & HUD Decluttering (`src/game/hud/`)
- **Typography & Grid (`hud.css`, `minimap/minimap.css`, `character/character.css`, `itemIcons.css`, `debug/debug.css`, `conversation.ts`, `menus.ts`, `debug/assetGalleryTab.ts`)**:
  - Introduce `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-6: 24px`, and `--font-floor: 12px`; raise every `7px–11.5px` / `0.65em–0.85em` declaration to `max(12px, ...)` (`>= 12px` at `textScale = 1`).
  - Add crisp `.btn:active` press transform/border feedback (`<= 120 ms` transition, disabled under `.reduced-motion`).
- **Decluttered HUD (`hints.ts`, `barks.ts`, `hudSync.ts`, `index.ts`)**:
  - `hints.ts`: Auto-hide onboarding control hints once the player completes initial movement/action or opens any overlay (persisting dismissal for the session, toggleable via `?` or Settings if needed).
  - `barks.ts` -> unified compact toast stack (`.toast-stack` in `zone-bc` / `zone-tr` capped at `MAX_VISIBLE = 4`) rendering barks, item pickups, and level-up notifications cleanly without colliding with `prompt.ts` or `hotbar.ts`.

## Data Flow

```text
HudStore (read-only ECS projection) -> HUD parts (bars/currencies rollCounter, toast stack, auto-hide hints)
User Input (key / click / backdrop) -> overlayMachine (XState v5) -> single active dialog + focus trap + gsapUi/motion reveal
Disabled / Unaffordable Click -> ui.ts / hotbar.ts -> refuse(): shake, `is-denied` colour and 'deny' audio
```
