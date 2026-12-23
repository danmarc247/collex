# Proposal: Slick Animated HUD and UX Overhaul

## Problem

Collex's UI stack currently splits overlay control across `src/game/hud/overlayMachine.ts` (which tracks only `inventory`, `settings`, `worldMap`, and `debug`) and ad-hoc imperative flags in `src/game/hud/index.ts` (`stationPanel`, `minimap.isExpanded()`, `conversation`, `pause`, `dead`). Backdrop-click dismissal exists only on `conversation.ts`, `Escape` uses a manual `if/else` chain, `ui.ts` plays audio with zero visual denial feedback on disabled/unaffordable clicks, HUD numbers snap without roll-up, bottom `hints.ts` clutter stays permanently visible, and dozens of CSS rules across `hud.css`, `minimap.css`, `character.css`, `itemIcons.css`, and `debug.css` drop below `12px` (`7px–11.5px`).

## Proposal

1. **Unified XState v5 Modal & Focus Coordinator (`src/game/hud/overlayMachine.ts`, `dialog.ts`, `index.ts`)**:
   - Consolidate all overlays (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) into one XState v5 mutual-exclusion coordinator with a unified modal backdrop, single `Escape` dismissal chain, focus trap/restoration, and zero overlapping or stuck panels.
2. **Cohesive Motion Language (`src/engine/gsapUi.ts`, `src/engine/motion.ts`)**:
   - Tighten dialog/panel reveals to fast logarithmic `expo.out` (`160–240 ms`) with tween cancellation on rapid toggles, staggered conversation lines/choices, smooth `animateScalar` counter roll-ups (HP, Scrip, XP, Compliance, Friction), tactile button press/hover micro-feedback (`<= 120 ms`), and immediate visual + audio denial feedback on every disabled or unaffordable action.
3. **Information Architecture, 12px Floor & Ergonomics (`hud.css`, `hints.ts`, `barks.ts`, `hotbar.ts`, panels)**:
   - Enforce a strict `>= 12px` computed font-size floor across all HUD/overlay stylesheets, align zones/panels to a 4px/8px Swiss-brutalist CSS grid, auto-hide onboarding `hints.ts` after initial movement or panel interaction, unify barks/pickups/level-ups into one compact toast stack, and expose visible `<kbd>` keycaps for 1-click/hotkey affordances.
4. **Reduced-Motion & `?test=1` Parity**:
   - Route all motion, roll-ups, and denial pulses through `isReducedMotion` so `?test=1`, `settings.reducedMotion`, and OS `prefers-reduced-motion` snap immediately with zero lag.

## Out of Scope

- New npm packages, external fonts, or audio packs (uses existing `xstate@5.33.5`, `gsap`, `motion`, `zustand`, and `zzfx`).
- Changes to `src/sim/` gameplay mechanics, 3D scene rendering (`three/webgpu`), or world-space combat text.
- Breaking any rule in [AGENTS.md](../../../../AGENTS.md).
