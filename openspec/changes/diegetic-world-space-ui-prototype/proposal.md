# Proposal: Diegetic World-Space UI Prototype

## Why

Collex's third design pillar (*"The staging shows: everything is a little too convenient, and the game quietly admits it, deadpan and slightly weird"*) is strongest when interface elements exist physically inside Sector Zero rather than exclusively as flat screen-space HUD overlays. Outpost-04 currently routes all station interactions directly to HTML/CSS modals. Before committing to a reusable world-space UI architecture or third-party spatial UI dependencies, Collex needs an evidence-based technology evaluation and a reversible vertical slice: an interactive, diegetic **Outpost-04 Compliance Terminal** built on the winning renderer-compatible strategy.

## What Changes

1. **Technology evaluation & ADR (`docs/engineering/decisions/ADR-0003-world-space-ui-strategy.md`)**:
   - Evaluate Strategy A (`@pmndrs/uikit@1.0.78`), Strategy B (Native Three.js `three/webgpu` + `three/tsl` + dirty-flagged `CanvasTexture` + native `THREE.Raycaster`), Strategy C (Native + `@pmndrs/glyph@0.1.0`), and Strategy D (`three-mesh-ui@6.5.4`), plus `@pmndrs/pointer-events@6.6.32` independently.
   - Disqualify candidates failing mandatory WebGPU / TSL / zero-GLSL / boot-budget gates and select **Strategy B (Native `CanvasTexture` + TSL Node Material)** with zero new npm dependencies and an explicit `WorldSpaceUIAdapter` seam for future reversibility.
2. **Reusable World-Space UI Subsystem (`src/engine/materials/terminalScreen.ts`, `src/game/worldUi/`)**:
   - Define `TerminalReadModel`, `TerminalPresentation`, `WorldSpaceUIAdapter`, `NativeCanvasWorldSpaceUIAdapter`, `ComplianceTerminalView`, and `TerminalInteractionController`.
   - Enforce strict unidirectional read-only projection from ECS (`Run`, `Health`, `Inventory`, `Clock`) to presentation with zero simulation mutation, zero per-frame texture uploads when unchanged, and deterministic lifecycle disposal.
3. **Outpost-04 Compliance Terminal Integration (`src/game/game.ts`)**:
   - Situate a physical industrial Compliance Terminal inside Outpost-04 (`projection_sanctuary`) with states: Idle, Proximity, Active (root menu + 3 read-only submenus: Operational Record, Equipment Register, Sector Directives), and Disconnection.
   - Include an optional, feature-flagged Entropy narrative interference variant (`low` / `moderate` / `high` / `extreme`) that preserves authoritative gameplay readouts and respects `reducedMotion`.
   - Capture mouse/keyboard input cleanly while active so combat, movement, skills, and inventory shortcuts cannot fire accidentally, and restore input/camera state on disconnect, range exit, Escape, scene transition, or mutually exclusive HUD overlay opening.
4. **Semantic Dependency Tracking & Verification**:
   - Register world-space terminal concepts and relationships under `engineering/semantics/` (`world-space-ui.json`), verifying zero reverse dependencies into simulation mechanics (`Run.friction`, loot, AI, saves).
   - Add unit, browser, and E2E acceptance tests covering every OpenSpec scenario and WebGL2 (`?forceWebGL=1`) parity.

## Capabilities

### New Capabilities

- `world-space-ui`: Reusable WebGPU/WebGL2-compatible world-space UI adapter boundary, TSL screen material, dirty-flagged canvas rendering, resource disposal, and read-only ECS projection.
- `outpost-terminal`: Physical Outpost-04 Compliance Terminal with Idle, Proximity, Active (Operational Record, Equipment Register, Sector Directives), Disconnection, and feature-flagged Entropy narrative presentation variants.
- `world-space-interaction`: Proximity detection, keyboard and UV raycast pointer interaction, input ownership capture (suppressing combat/movement/skills), occlusion/focus restoration, and accessible fallback support.

### Modified Capabilities

- None (experimental vertical slice; existing Outpost-04 stations and HUD modals remain intact and reversible).

## Impact

- **Dependencies**: 0 new npm packages added (Strategy B uses existing `three/webgpu`, `three/tsl`, and standard Canvas 2D).
- **Affected code**: New `src/engine/materials/terminalScreen.ts`, new `src/game/worldUi/*`, minimal reversible hook in `src/game/game.ts`, new semantic dependency declarations in `engineering/semantics/`, ADR in `docs/engineering/decisions/ADR-0003-world-space-ui-strategy.md`, and tests under `tests/unit/worldUi/` and `tests/e2e/`.
- **Performance**: ≤ 4 additional draw calls for one terminal, 0 texture uploads during idle frames, full GPU resource disposal on scene exit.
- **Reversibility**: Removing the `src/game/worldUi/` wiring from `src/game/game.ts` cleanly reverts Outpost-04 without touching `src/sim/`.
