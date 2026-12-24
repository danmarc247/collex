# Tasks: Clean layer boundaries

## 1. Shared contracts
- [x] 1.1 Create `src/game/contracts/` for the types that view, HUD and story share, so that they need not import each other.

## 2. Decoupling
- [x] 2.1 Decouple `src/game/view/` (`actors/index.ts`, `actors/labels.ts`) from `src/game/hud/state.ts` and `src/game/feedback.ts` via `src/game/contracts/`, and verify zero `sim` mutations in `src/game/view/` and `src/engine/`.
- [x] 2.3 Isolate `three` usage in `src/game/hud/` behind a single 3D preview folder and remove all other `three` imports from `src/game/hud/`.
- [x] 2.4 Verify that `src/game/game.ts` puts the parts together and only the session steps the simulation.

## 3. Rules and tests
- [x] 3.1 Add the missing borders to `.dependency-cruiser.cjs`: `view-no-story`, `story-no-projection`, `hud-view-readers-only`.
- [x] 3.2 Add the same borders and their tests to `engineering/policies/`.
- [x] 3.3 Add the same borders to the import scan and test that it agrees with dependency-cruiser.
