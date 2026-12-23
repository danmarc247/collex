# Tasks: Clean 5-Layer Unidirectional Boundaries Architecture

## 1. Shared Contracts & Subsystem Barrel Facades
- [ ] 1.1 Create `src/game/contracts/index.ts` for shared cross-layer interfaces (`View`, `ViewContext`, `FrameInfo`, `FeedbackOptions`, `Narrator`, `StoryDialogState`, `HudState`, `HudIntents`) and pure display catalogs so `view/`, `hud/`, and `story/` never cross-import each other.
- [ ] 1.2 Add explicit `index.ts` barrel facades to every subsystem lacking one (`src/sim/index.ts`, `src/sim/ai/index.ts`, `src/sim/enemies/index.ts`, `src/sim/lore/index.ts`, `src/sim/systems/index.ts`, `src/engine/index.ts`, `src/engine/assets/index.ts`, `src/engine/fx/index.ts`, `src/engine/materials/index.ts`, `src/engine/navigation/index.ts`, `src/engine/physics/index.ts`, `src/game/view/index.ts`).
- [ ] 1.3 Update cross-subsystem imports across `src/` and `tests/` to import through subsystem `index.ts` barrels instead of deep internal files.

## 2. Layer Boundary Decoupling (`engine/`, `view/`, `hud/`, `game.ts`)
- [x] 2.1 Decouple `src/game/view/` (`actors/index.ts`, `actors/labels.ts`) from `src/game/hud/state.ts` and `src/game/feedback.ts` via `src/game/contracts/`, and verify zero `sim` mutations in `src/game/view/` and `src/engine/`.
- [ ] 2.2 Decouple `src/game/hud/` from `src/sim/`, `src/game/view/`, and `src/game/story/` by projecting all HUD values into `HudState` in `src/game/hudSync.ts` and moving pure display helpers/tables out of `sim/` and `view/`.
- [x] 2.3 Isolate `three` usage in `src/game/hud/` (`statsOverlay.ts`, `debug/librarySamples.ts`) behind a single explicit 3D preview/stats adapter boundary and remove all remaining `three` imports from `src/game/hud/`.
- [ ] 2.4 Verify `src/game/game.ts` as the thin composition root wiring `sim -> views -> hud -> audio -> story` with unidirectional flow (`HudIntents` -> `Command[]` / `Actions` -> `step()` -> `hudSync`).

## 3. Executable Rules, Scenario Tests & CI Gates
- [ ] 3.1 Tighten `.dependency-cruiser.cjs` with `error`-severity rules for all 5 layer boundaries, read-only sim observer rules for `engine/` and `view/`, HUD isolation (`no-sim`, `no-view`, `no-story`, `no-three` outside adapter), and `no-cross-subsystem-deep-import`.
- [ ] 3.2 Update `engineering/policies/architecture.rego` and add OPA policy unit tests matching all 5-layer and barrel-facade rules with zero allowlisted layer exceptions.
- [ ] 3.3 Update `tests/unit/architecture/boundaries.test.ts` and add unit tests covering barrel completeness, zero deep cross-subsystem imports, HUD decoupling, composition root wiring, and sim/engine/view read-only invariants.
- [ ] 3.4 Run `npm run architecture:check`, `npm run policy:test`, and `npm run verify`, capture a runtime screenshot for owner sign-off, and reconcile `verification.md` and `ARCHITECTURE.md`.
