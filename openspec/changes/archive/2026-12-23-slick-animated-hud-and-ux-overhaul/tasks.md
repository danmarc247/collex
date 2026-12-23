# Tasks: Slick Animated HUD and UX Overhaul

## 1. Unified Coordinator & Backdrop Dismissal
- [x] 1.1 Expand `src/game/hud/overlayMachine.ts` to manage all seven overlays (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) with mutual exclusion, `ESCAPE` and `BACKDROP_CLICK` dismissal, and `FLOW_LEFT_PLAY` cleanup.
- [x] 1.2 Add a shared modal backdrop and `onBackdropDismiss` hook in `src/game/hud/dialog.ts`, removing ad-hoc document click handling from `src/game/hud/conversation.ts` and wiring consistent focus trap and restoration.
- [x] 1.3 Refactor `src/game/hud/index.ts` so `render()`, `onKeyDown()` (`Escape`, `M`, `N`, `Tab`/`F9`), `capturesInput()`, and `data-overlay` read exclusively from the unified `overlayMachine` coordinator.
- [x] 1.4 Unit test `tests/unit/hud/overlayMachine.test.ts` covering mutual exclusion across all seven overlays, deterministic `Escape` and backdrop dismissal, flow transitions, and `capturesInput()` parity.

## 2. Motion Language, Counters & Denial Feedback
- [x] 2.1 Tune `src/engine/gsapUi.ts` reveals (`animateDialogReveal`, `animateConversationLines`) to `160–240 ms` `expo.out` with tween cancellation on rapid reopen, and add a refusal shake (`src/engine/denialShake.ts`) with `isReducedMotion` bypass.
- [x] 2.2 Update `src/engine/motion.ts` (`animatePanelIn` `180 ms` `LOG_EASE`) and add `rollCounter` backed by `animateScalar` with per-element tween cancellation and instant snap in `?test=1` / reduced-motion mode.
- [x] 2.3 Wire `rollCounter` into `src/game/hud/bars.ts`, `src/game/hud/currencies.ts`, and `src/game/hud/character/` XP/stat readouts without mutating store or ECS state.
- [x] 2.4 Add tactile `.btn:active` press feedback (`<= 120 ms`) and visual + `deny` audio feedback in `src/game/hud/ui.ts`, `src/game/hud/hotbar.ts`, and `src/game/hud/stations/` for disabled or unaffordable actions, plus visible keycaps across primary actions.

## 3. Typography Floor, HUD Decluttering & Verification
- [x] 3.1 Enforce a strict `>= 12px` minimum font-size floor and `4px`/`8px` Swiss-brutalist CSS grid tokens across `src/game/hud/hud.css`, `src/game/hud/minimap/minimap.css`, `src/game/hud/character/character.css`, `src/game/hud/itemIcons.css`, `src/game/hud/debug/debug.css`, `conversation.ts`, `menus.ts`, and `debug/assetGalleryTab.ts`.
- [x] 3.2 Update `src/game/hud/hints.ts` to auto-hide onboarding hints after initial movement/overlay interaction, and unify `src/game/hud/barks.ts` + `src/game/hudSync.ts` notifications into a compact bounded toast stack (`<= 4` visible).
- [x] 3.3 Add unit & browser tests covering `rollCounter`, denial feedback, `>= 12px` computed font floor across all panels, hint auto-hide, toast stacking, rapid overlay transitions, and `?test=1` / `reducedMotion` instant snap.
- [x] 3.4 Run `npm run verify` (`typecheck`, `lint`, `architecture:check`, unit, browser, `build`, `e2e`, `openspec validate`, `spec:trace`), capture HUD/overlay screenshots under normal and `?forceWebGL=1` modes for owner review, and update `verification.md`. (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation; look approved by the owner on 23 Dec 2026 as built)
