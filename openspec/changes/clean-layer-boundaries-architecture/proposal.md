# Proposal: Clean 5-Layer Unidirectional Boundaries Architecture

## Problem

Collex already enforces basic `src/sim/` purity and `src/engine/` isolation, yet `.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `tests/unit/architecture/boundaries.test.ts` leave major layer and facade gaps open (tracked as Gaps 2–5 in [ARCHITECTURE.md](../../../ARCHITECTURE.md)):

- `src/game/hud/` directly imports `src/sim/` internals (traits, items, tuning, hex, ecology, lore), `src/game/view/` tileset/model modules, `src/game/story/probe`, `src/game/flow`, and `three/webgpu` (`statsOverlay.ts`, `debug/librarySamples.ts`).
- `src/game/view/actors/` imports `src/game/hud/state.ts` and `src/game/feedback.ts`, creating a `src/game/` cycle between `view/` and `hud/`.
- Most subsystems (`sim/ai`, `sim/enemies`, `sim/lore`, `sim/systems`, `engine/assets`, `engine/fx`, `engine/materials`, `engine/navigation`, `engine/physics`, `game/view`) lack `index.ts` barrel facades, permitting 140+ deep internal imports across subsystem boundaries.

## Proposal

Establish and mechanically enforce a strict, zero-violation **5-layer unidirectional architecture**:

1. **`src/sim/`**: Pure deterministic simulation — zero `three`, zero DOM/browser packages, zero `src/engine/`, zero `src/game/`.
2. **`src/engine/`**: Renderer, audio, input, loaders, physics/nav/motion adapters — zero `src/game/`, zero `src/sim/` mutations.
3. **`src/game/view/`**: Read-only 3D projection of ECS/Sim state — zero `src/game/hud/`, zero `src/sim/` mutations.
4. **`src/game/hud/`**: Read-only HTML/CSS projection of Zustand `HudState` + emits `HudIntents` only — zero `three` (except one isolated 3D preview/stats adapter), zero direct `src/sim/`, `view/`, or `story/` imports.
5. **`src/game/game.ts`**: Thin composition root wiring `sim -> views -> hud -> audio -> story` with one-way data flow.

Enforce explicit `index.ts` barrel facades per subsystem, forbid cross-subsystem deep internal imports, align `.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `tests/unit/architecture/boundaries.test.ts`, and gate CI via `npm run verify`.

## Out of Scope

- Migrating from layer-first folders (`src/sim/`, `src/engine/`, `src/game/`) to domain-first folders (`src/world/`, `src/characters/`, `src/narrative/`, `src/quests/`), which remains Phase 4 in [ARCHITECTURE.md](../../../ARCHITECTURE.md).
- Gameplay balance, visual look changes, new assets, or new third-party npm packages.

## Rules & Dependencies

- Adheres strictly to [AGENTS.md](../../../AGENTS.md): no new npm packages, no asset changes, `src/sim/` stays pure, `?forceWebGL=1` boot unaffected.
