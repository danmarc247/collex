# ADR-0003 — World-Space UI Rendering and Interaction Strategy

Recorded 2026-12-21 for OpenSpec change `diegetic-world-space-ui-prototype`.

## Context and Requirements

Collex requires a reusable, reversible world-space UI architecture for diegetic in-world terminals (starting with the Outpost-04 Compliance Terminal). Mandatory repository gates (`AGENTS.md` Rules 1–6, `GAME.md` Quality Bar) require:

- Compatibility with pinned `three@0.187.0`, `WebGPURenderer`, and `?forceWebGL=1` (WebGL 2 fallback).
- Zero `WebGLRenderer`, `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, or raw GLSL.
- Zero simulation (`src/sim/`) dependency on `three` or the DOM; deterministic simulation preserved.
- AGPL-3.0-compatible open-source licensing; boot download under 5 MB; ≤ 5 draw calls for an ordinary terminal; zero idle GPU texture uploads; explicit resource disposal.

## Evaluated Candidates (Verified via npm Registry & Source Documentation, Dec 2026)

| Candidate | Version | Licence | Unpacked Size | Key Dependencies | Mandatory Gate Result |
|---|---|---|---|---|---|
| `@pmndrs/uikit` (Strategy A) | `1.0.78` | MIT (`SEE LICENSE IN LICENSE`) | `1.68 MB` (+ `4.70 MB` default / `2.29 MB` horizon kits) | `yoga-layout`, `@pmndrs/msdfonts`, `@preact/signals-core`, `@zappar/msdf-generator`, `zod` | **Disqualified (v1.x)**: v1.x relies on legacy material customization; full WebGPU/TSL node-material support is targeted for `uikit 2.0`. |
| **Native `three/webgpu` + `three/tsl` + `CanvasTexture` + `THREE.Raycaster` (Strategy B)** | Built-in (`three@0.187.0`) | MIT | `0 B` additional | None | **PASS (16/16 gates)** |
| `@pmndrs/glyph` (Strategy C) | `0.1.0` | MIT | `7.44 MB` | `ajv`, `ktx-parse`, `oxc-parser`, `oxc-walker`, `oxc-resolver`, `suspend-react`, `gltf-validator`, `unicode-segmenter` (+ `react`, `vue`, `typegpu` peer deps) | **Disqualified**: 7.44 MB unpacked exceeds Collex's < 5 MB boot budget; v0.1.0 pre-release maturity; pulls React/parser tooling into runtime deps. |
| `three-mesh-ui` (Strategy D) | `6.5.4` | MIT | `2.08 MB` | `three >= 0.144.0` | **Disqualified**: Unmaintained since 2023-03-24; relies on legacy GLSL `ShaderMaterial` / `onBeforeCompile` incompatible with `WebGPURenderer`. |
| `@pmndrs/pointer-events` *(auxiliary)* | `6.6.32` | MIT | `112 KB` | `{}` (none) | Passes basic gates, but augments `THREE.Object3D` and introduces a second pointer dispatcher alongside `src/engine/input.ts`. Unnecessary for planar UV raycasting. |

## Weighted Evaluation (Pass/Provisional Scoring)

| Criterion | Weight | Strategy A (`uikit` 1.x) | **Strategy B (Native TSL + Canvas)** | Strategy C (`glyph` 0.1) | Strategy D (`three-mesh-ui`) |
|---|---:|---:|---:|---:|---:|
| Renderer compatibility & reliability | 20% | 0 (fail) | **19** | 12 | 0 (fail) |
| Runtime performance | 15% | 11 | **14** | 10 | 6 |
| Architectural integration | 15% | 10 | **15** | 8 | 5 |
| Interaction quality | 10% | 8 | **9** | 6 | 5 |
| Visual & typography quality | 10% | 8 | **8** | 9 | 6 |
| Maintainability | 10% | 7 | **9** | 4 | 2 |
| Dependency footprint | 5% | 2 | **5** | 1 | 3 |
| Accessibility | 5% | 3 | **5** | 2 | 2 |
| Testability | 5% | 3 | **5** | 2 | 2 |
| Project maturity & maintenance | 5% | 4 | **5** | 1 | 0 |
| **Total** | **100%** | **Disqualified** | **94 / 100** | **Disqualified** | **Disqualified** |

## Decision

**Adopt Strategy B: Native Three.js `three/webgpu` + `three/tsl` Node Material + dirty-flagged `CanvasTexture` + native `THREE.Raycaster` UV hit-testing**, encapsulated behind a swappable `WorldSpaceUIAdapter` interface (`src/game/worldUi/`).

- **TSL Screen Material** (`src/engine/materials/terminalScreen.ts`): `MeshStandardNodeMaterial` sampling the `CanvasTexture` with uniform-driven CRT scanlines, subtle glass vignette, Entropy interference modulation, and strictly clamped emissive output (`<= 2.4`).
- **Dirty-Revision Gating**: `NativeCanvasWorldSpaceUIAdapter` redraws the `1024×768` Canvas 2D surface and sets `texture.needsUpdate = true` only when `TerminalPresentation.revision` changes (zero GPU texture uploads during idle frames).
- **Accessibility**: Keyboard-only navigation plus a lightweight `aria-live` DOM mirror so screen-reader and reduced-motion users receive identical operational data without a second global store.

## Known Limitations & Reconsideration Triggers

- **Limitation**: `CanvasTexture` text sharpness is bounded by canvas pixel resolution (`1024×768`) rather than infinite analytical outlines, and complex nested scrollable flexbox layouts require manual Canvas 2D layout code.
- **Reconsideration triggers**: Re-evaluate `@pmndrs/uikit` once a stable `2.0` release ships native `three/tsl` `WebGPURenderer` support without `onBeforeCompile`, or `@pmndrs/glyph` once it reaches `1.0` with a lean vanilla Three.js-only bundle (`< 500 KB`), *if* Collex later requires complex scrollable multi-window diegetic interfaces. Because rendering is isolated behind `WorldSpaceUIAdapter`, swapping backends requires zero gameplay changes.

## Removal / Rollback Strategy

Remove the `src/game/worldUi/` integration in `src/game/game/worldTerminal.ts`, delete `src/game/worldUi/` and `src/engine/materials/terminalScreen.ts`, and remove the semantic entries in `engineering/semantics/`. Zero simulation files (`src/sim/`) are affected.
