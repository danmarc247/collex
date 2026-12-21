# Tasks: Gorgeous Character Sheet and Inventory UI

## 1. Simulation Support (`src/sim/`)
- [x] 1.1 Add optional `locked` and `grantedSkill` fields to `Item` in `src/sim/items/types.ts` and preserve them in `src/sim/save.ts` Zod schemas with backward-compatible defaults.
- [x] 1.2 Add `{ type: 'toggle_lock'; itemId: number }` to `src/sim/actions.ts` and `src/sim/economy/index.ts`, guarding `scrap`, `sell`, and `drop` against locked items.

## 2. Pure View Models, 3D Rig Viewport & Editorial UI (`src/game/hud/`)
- [x] 2.1 Implement pure `src/game/hud/character/bagLogic.ts` for deterministic filtering (`ALL`, `WEAPONS`, `ARMOR`, `MODULES`, `SKILL-GRANTING`) and deterministic sorting (`TIER`, `LEVEL`, `VALUE` with `item.id` tie-break).
- [ ] 2.2 Extend `src/game/hud/character/characterMath.ts` with Offense (DPS/Hit/Crit), Survival (EHP/Armor/Shield/Resistances), Mobility (Move/Dodge), Active Survival Passives, Ailment Mastery, hover/focus formula strings, and `1-2-3-4` Granted Skill Preview resolution.
- [ ] 2.3 Implement `src/game/hud/character/rigViewport.ts` (`three/webgpu` + `three/tsl`, `?forceWebGL=1` parity): orbital drag/keyboard/gamepad yaw, live weapon/armor silhouette, dynamic ailment/suit accent glow preview, and strict pause on close.
- [ ] 2.4 Rebuild the left column in `src/game/hud/inventory.ts` with the 3D K-04 Rig Viewport, 6 magnetic equipment slots with Lens/Cue socket badges and calibration pips, and the `1-2-3-4` Granted Skill Preview Strip.
- [ ] 2.5 Rebuild the center column in `src/game/hud/inventory.ts` with filter pills, sort cycle button, 40-cell tactical bag grid (tier bars, glyphs, lock/calibration badges), and 1-click Equip/Compare/Scrap/Lock actions.
- [ ] 2.6 Rebuild the right column in `src/game/hud/inventory.ts` with the dual-mode D3 Combat Profile (radial/bar breakdown + hover/focus formula tooltips) and Side-by-Side Item Comparison Card (green/red deltas, granted skill preview, affix roll bars, `0..15` calibration pips).
- [ ] 2.7 Update `src/game/hud/hud.css` and `src/game/hud/character/character.css` for the responsive `1280x720` to `4K` 3-column Swiss-brutalist layout (`Bodoni Moda` + `IBM Plex Mono` tabular numerals, strict `>= 12px` / `>= 13px` floors, WCAG AA contrast, zero overflow).
- [ ] 2.8 Wire logarithmic GSAP reveal/cancel (`src/engine/gsapUi.ts`) and full keyboard + gamepad focus traversal (`src/game/hud/dialog.ts`, `src/game/hud/inventory.ts`) so close buttons and `Escape` remain responsive on frame 0.

## 3. Scenario Tests, Performance & Verification
- [x] 3.1 Write unit tests in `tests/unit/hud/inventorySheet.test.ts` covering `toggle_lock` protection (`scrap`/`sell`/`drop`), `bagLogic` filters & deterministic sorting, Combat Profile EHP/DPS/formula outputs, and `1-2-3-4` skill preview resolution.
- [ ] 3.2 Write browser tests in `tests/browser/inventorySheet.browser.test.ts` covering 3-column `1280x720` & `3840x2160` layout, `textScale` `0.85`/`1.3` with `>= 12px` font floor & zero overflow, dual-mode Profile <-> Comparison switching, Lens/Cue socket badges, GSAP close/`Escape` responsiveness, and keyboard/gamepad traversal.
- [ ] 3.3 Write browser/WebGL2 tests in `tests/browser/rigViewport.browser.test.ts` covering 3D K-04 rig orbital drag-rotate, weapon/ailment glow preview (read-only ECS), pause-on-close, and `?forceWebGL=1` `60 FPS` (`<= 16.6 ms`) frame budget.
- [ ] 3.4 Run `npm run verify`, capture screenshots across `1280x720` and `4K` (Combat Profile mode, Side-by-Side Comparison mode, active ailment rig preview) for owner sign-off, and reconcile `verification.md`.
