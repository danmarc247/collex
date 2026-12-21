# Design: Diegetic World-Space UI Prototype

## Context

Collex runs on `three@0.187.0` with `WebGPURenderer` and mandatory `?forceWebGL=1` (WebGL 2 backend) parity. `AGENTS.md` Rule 1 forbids `WebGLRenderer`, `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, `EffectComposer`, and raw GLSL. `src/sim/` is strictly headless and deterministic (no `three`, no DOM, no `Math.random()`, no `Date.now()`).

We evaluated four rendering strategies and one pointer-event library against mandatory gates and weighted criteria (detailed in `docs/engineering/decisions/ADR-0003-world-space-ui-strategy.md`):

| Strategy | Candidate | Mandatory Gates | Weighted Score (/100) | Verdict |
|---|---|---|---|---|
| **A** | Vanilla `@pmndrs/uikit@1.0.78` (+ `yoga-layout`, `@zappar/msdf-generator`, 1.68 MB unpacked) | **FAIL** on v1.x WebGPU/TSL gate (`1.0.78` relies on legacy GLSL material customization; TSL/WebGPU is v2.0 roadmap) | Disqualified (provisional 64) | Rejected for v1.x; revisit if v2 TSL ships |
| **B** | **Native Three.js (`three/webgpu` + `three/tsl` + `CanvasTexture` + `THREE.Raycaster`)** | **PASS (all 16 gates)** | **91 / 100** | **Selected** |
| **C** | Native + `@pmndrs/glyph@0.1.0` (7.44 MB unpacked, `suspend-react`, `oxc-parser`, `typegpu` peer deps) | **FAIL** on boot-budget & maturity/dependency hygiene gates (7.44 MB unpacked > 5 MB boot budget; v0.1.0 alpha) | Disqualified (provisional 58) | Rejected |
| **D** | `three-mesh-ui@6.5.4` (unmaintained since 2023-03-24) | **FAIL** (`ShaderMaterial` / legacy GLSL, incompatible with `WebGPURenderer`) | Disqualified | Rejected |
| *(Aux)* | `@pmndrs/pointer-events@6.6.32` (112 KB, MIT) | Passes basic gates, but augments `THREE.Object3D` and duplicates `src/engine/input.ts` | N/A | Deferred; native `THREE.Raycaster` UV hit-testing is zero-dependency and sufficient |

## Goals / Non-Goals

### Goals

- Establish a clean, swappable `WorldSpaceUIAdapter` boundary separating ECS read models, presentation/navigation state, and Three.js rendering.
- Render an industrial Outpost-04 Compliance Terminal in `projection_sanctuary` using `three/webgpu` + `three/tsl` + dirty-flagged `CanvasTexture` (`<= 4` draw calls, `0` texture uploads when idle).
- Provide five lifecycle states: Idle, Proximity, Active (root + Operational Record, Equipment Register, Sector Directives), and Disconnection.
- Support an optional, feature-flagged Entropy narrative interference variant (`low` / `moderate` / `high` / `extreme`) that never alters authoritative gameplay numbers or simulation state.
- Capture gameplay input cleanly while active so combat, movement, skills, and inventory shortcuts do not fire, and restore input/focus cleanly on disconnect or scene transition.
- Provide an accessible DOM mirror (`aria-live` / screen-reader summary) and full keyboard-only operation + `reducedMotion` compliance.

### Non-Goals

- Adding React, React Three Fiber, or any new runtime npm packages.
- Adding new economic transactions, crafting, or progression mechanics to the terminal (read-only views only).
- Replacing existing Outpost-04 NPC stations or HTML/CSS HUD panels.
- XR / WebXR controller pointer integration.

## Architecture

### Layering & Dependency Boundaries

All new modules strictly obey `.dependency-cruiser.cjs` and `tests/unit/architecture/boundaries.test.ts`:

```text
src/engine/materials/terminalScreen.ts     (imports ONLY three/webgpu, three/tsl)
src/game/worldUi/
├── types.ts                               (interfaces & theme tokens; imports only sim types)
├── readModel.ts                           (pure ECS -> immutable TerminalReadModel projection)
├── presentation.ts                        (state machine, menus, Entropy variants, dirty revision)
├── canvasRenderer.ts                      (Canvas 2D layout + UV hit-target generation)
├── nativeCanvasAdapter.ts                 (WorldSpaceUIAdapter impl: CanvasTexture + TSL screen)
├── terminalView.ts                        (physical casing, screen mesh, beacon, UV raycasting)
├── interactionController.ts               (proximity, focus, keyboard/pointer routing, capture)
└── index.ts                               (public barrel)
```

- `src/engine/materials/terminalScreen.ts` imports neither `src/sim/` nor `src/game/`.
- `src/game/worldUi/` imports neither `src/game/hud/` nor `src/game/view/` (zero circular dependencies, zero `view-no-hud` violations).
- `src/sim/` is completely untouched; rendering never writes ECS traits or consumes simulation RNG.

### Data Flow

1. **Read Model (`buildTerminalReadModel`)**: Reads `Run`, `Health`, `Inventory`, `Clock`, and `level` metadata from `Sim` into an immutable `TerminalReadModel` snapshot. Invalid or missing traits fall back safely to deterministic sentinel values.
2. **Presentation (`TerminalPresentationController`)**: Combines `TerminalReadModel`, lifecycle state (`idle` | `proximity` | `active`), active submenu (`root` | `operational_record` | `equipment_register` | `sector_directives`), selected index, and optional `narrativeExperiment` flag (`Run.friction` -> `low` [0..24], `moderate` [25..54], `high` [55..84], `extreme` [85..100]). Computes a deterministic content signature; increments `revision` only when visible content actually changes.
3. **Adapter (`NativeCanvasWorldSpaceUIAdapter`)**: Compares `presentation.revision` against `lastRenderedRevision`. Only on mismatch (or resize) does it redraw the `1024×768` Canvas 2D surface and set `texture.needsUpdate = true`. TSL uniforms (`uTime`, `uIntensity`, `uFocus`, `uEntropy`, `uReducedMotion`) update cheaply per frame without texture uploads.
4. **Physical Terminal (`ComplianceTerminalView`)**: Placed in Outpost-04's central rotunda at `(26.5, 0, 14.5)` (open floor north-east of spawn `(23, 17)`, clear of existing stations and the SE spawn sightline), facing K-04. Uses 3 meshes total:
   - Merged industrial steel casing + angled console shroud + base pedestal (`MeshStandardNodeMaterial`, near-black wet industrial metal, 1 draw call).
   - Illuminated recessed screen plane (`PlaneGeometry`, `TerminalScreenMaterial` TSL node material with `CanvasTexture`, 1 draw call, UV raycast target).
   - Restrained cyan/amber/crimson status indicator strip (`MeshStandardNodeMaterial`, 1 draw call).
   - Total incremental draw calls: **3** (budget: `<= 5`).
5. **Interaction (`TerminalInteractionController`)**:
   - Proximity radius: `3.4 m` (hysteresis disconnect radius: `4.2 m`).
   - Respects existing station interaction priority (`Run.nearStation === ''` takes precedence so existing NPC/station prompts are never hijacked).
   - Activation: `interact` action (`KeyF`/`KeyE`) while in proximity, or pointer click on the terminal screen mesh while within proximity.
   - While `active`: `isCaptured()` returns `true`. `src/game/game.ts` suppresses combat (`attack`, `dodge`, `skill1..4`, `stim`), movement (`moveX`, `moveZ`, `moveTo`), and `inventory` shortcuts, routing navigation keys (`ArrowUp`/`ArrowDown`/`KeyW`/`KeyS`, `Enter`/`Space`, `Escape`/`Backspace`) and screen-mesh UV pointer hover/click directly to the terminal controller.
   - Owner-approved camera framing: activating the terminal engages `CameraRig.setFocusOverride(...)`, smoothly zooming and tilting toward the terminal screen (`distance = 2.95 m`, `pitch = 20°`, aligned to terminal facing) and restoring the exact prior gameplay `azimuth`, `pitch`, and `distance` on disconnect.
   - Entropy narrative interference is gated behind a feature flag (`narrativeExperimentEnabled: false` by default, enabled via `?worldUiNarrative=1`).
   - Disconnection triggers: selecting `DISCONNECT`, pressing `Escape`, walking beyond disconnect radius, scene/level change, player death (`Run.flow === 'dead'`), or opening a mutually exclusive HUD overlay.

### Risks & Mitigations

- **Canvas 2D crispness at oblique angles**: Use `1024×768` texture resolution with `anisotropy = 4` (clamped to renderer max) and high-contrast monospaced typography (`IBM Plex Mono` / monospace fallback) so text stays readable at gameplay camera distance and oblique angles.
- **ACESFilmic + Bloom blow-out**: Clamp TSL `emissiveNode` strictly (`<= 2.4`), matching `terminalHologram.ts` safety guards.
- **Resource leaks across scene reloads**: Every `BufferGeometry`, `CanvasTexture`, `NodeMaterial`, and DOM mirror node is owned and explicitly disposed by `ComplianceTerminalView.dispose()` and `NativeCanvasWorldSpaceUIAdapter.dispose()`, verified by unit tests.
