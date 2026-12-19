# Design: Clean 5-Layer Unidirectional Boundaries Architecture

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../AGENTS.md) and [ARCHITECTURE.md](../../../ARCHITECTURE.md).
- Applicable skills in `.agents/skills/`:
  - `analyze-impact` (dependency-cruiser edge inspection, shared interface and worker impact analysis)
  - `game-systems` (pure ECS world/step boundaries, read-only observer discipline, `HudState` / `HudIntents` / `Command` flow)
  - `ui-input-accessibility` (HTML/CSS HUD isolation over Zustand store without simulation or Three.js coupling)
  - `verify-game` & `test-strategy` (static architecture checks, OPA policy tests, unit/browser/e2e verification)

## Target 5-Layer Unidirectional Graph

```text
                ┌──────────────────────────┐
                │   src/game/game.ts       │  5. Thin composition root
                │   (+ boot, hudSync)      │     (wires sim, views, hud, audio, story)
                └──┬──────┬───────┬─────┬──┘
                   │      │       │     │
         ┌─────────▼──┐ ┌─▼─────┐ │   ┌─▼──────────┐
         │ game/view/ │ │ story │ │   │ game/hud/  │  3 & 4. Read-only projections
         └─────┬──────┘ └───┬───┘ │   └─────┬──────┘
               │            │     │         │ (isolated 3D preview adapter only for three)
               ▼            ▼     ▼         ▼
        ┌──────────────────────────────────────┐
        │         src/game/contracts/          │  Shared pure TS contracts & display catalogs
        └──────────────────┬───────────────────┘
                           │
               ┌───────────▼───────────┐
               │      src/engine/      │  2. Infra & adapters (zero game/, zero sim mutations)
               └───────────┬───────────┘
                           │ (read-only types/schemas only)
               ┌───────────▼───────────┐
               │       src/sim/        │  1. Pure deterministic sim (zero three/DOM/engine/game)
               └───────────────────────┘
```

## Module Changes

### 1. Shared Contracts (`src/game/contracts/` — new)
- Introduce `src/game/contracts/index.ts` holding shared interface contracts and static display metadata that previously forced `view <-> hud <-> story` cycles:
  - `View`, `ViewContext`, `FrameInfo`, `FeedbackOptions`
  - `HudState`, `HudIntents`, `FloatText`, `LootLabel`, `EnemyBar`, `MinimapDot`, `Settings`, `FlowName` (HUD-facing plain DTOs with no `src/sim/` type imports where decoupled, or mapped cleanly through `hudSync`)
  - `Narrator`, `StoryDialogState`
  - Pure data catalogs needed by both World Atlas / Asset Gallery HUD and 3D level/actor views (tileset metadata, palette swatches, installment tables) extracted out of `src/game/view/level/tilesets.ts` into pure data modules.

### 2. Explicit Barrel Facades (`index.ts`)
- Add `index.ts` barrels to every subsystem that currently lacks one:
  - `src/sim/`: `index.ts`, `ai/index.ts`, `enemies/index.ts`, `lore/index.ts`, `systems/index.ts` (alongside existing `economy/index.ts`, `items/index.ts`, `level/index.ts`).
  - `src/engine/`: `index.ts`, `assets/index.ts`, `fx/index.ts`, `materials/index.ts`, `navigation/index.ts`, `physics/index.ts` (alongside `audio/index.ts`).
  - `src/game/`: `contracts/index.ts`, `view/index.ts` (alongside `view/actors/index.ts`, `view/fx/index.ts`, `view/level/index.ts`, `hud/index.ts`, `story/index.ts`).
- Re-export public APIs and contract types from each subsystem `index.ts`, and update callers across `src/` and `tests/` to import via barrel facades.

### 3. Layer Decoupling
- **`src/sim/`**: Zero changes to simulation behavior; expose clean barrel facades (`createSim`, `step`, `summarize`, `traits`, `events`, `actions`, etc.).
- **`src/engine/`**: Zero `src/game/` imports; permit read-only `src/sim` type/pure-helper imports only (forbid `createSim`, `destroySim`, `step`, `deployToSector`).
- **`src/game/view/`**: Remove imports of `src/game/hud/state.ts` and `src/game/feedback.ts` in `actors/index.ts` and `actors/labels.ts` by targeting `src/game/contracts`; prohibit `sim` mutation entry points.
- **`src/game/hud/`**:
  - Remove all direct `src/sim/` imports from `hud/` (`state.ts`, `strings.ts`, `hotbar.ts`, `inventory.ts`, `itemview.ts`, `itemIcons.ts`, `itemActions.ts`, `floats.ts`, `icons.ts`, `inventoryViz.ts`, `worldMap.ts`, `minimap/*`, `character/*`, `stations/*`, `debug/*`). `src/game/hudSync.ts` projects all display values, item descriptions, stat sheets, and sector lore into `HudState`.
  - Remove `src/game/view/`, `src/game/story/`, and `src/game/flow` imports from `hud/` (`worldMap.ts`, `debug/atlasTabs.ts`, `debug/assetGalleryTab.ts`, `debug/inkTab.ts`, `debug/librarySamples.ts`).
  - Isolate `three/webgpu` usage in `src/game/hud/` (`statsOverlay.ts` and debug preview) behind a single explicit adapter (`src/game/hud/previewAdapter.ts`), leaving all other `src/game/hud/**` files with zero `three` imports.
- **`src/game/game.ts`**: Remains the composition root creating `sim`, `views`, `hud`, `audio`, and `narrator`, translating `HudIntents` into `pending: Command[]` or flow transitions, and copying frame telemetry via `hudSync`.

### 4. Executable Policy & CI Gates
- **`.dependency-cruiser.cjs`**: Add `error`-level rules:
  - `engine-no-sim-mutations`
  - `view-no-hud` and `view-no-sim-mutations`
  - `hud-no-sim`, `hud-no-view`, `hud-no-story`, `hud-no-three-outside-adapter`
  - `no-cross-subsystem-deep-import` (cross-subsystem edges must resolve to `<subsystem>/index.ts`)
- **`engineering/policies/architecture.rego`**: Mirror all 5-layer rules and deep-import checks in `derived_violations` and add corresponding OPA tests in `engineering/policies/`.
- **`tests/unit/architecture/boundaries.test.ts`**: Enforce barrel completeness, zero deep imports, zero HUD `sim`/`three`/`view`/`story` leaks, and zero `engine`/`view` sim mutations, retiring Gap 2/3/4/5 allowlist workarounds.
