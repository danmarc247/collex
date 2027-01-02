# Architecture Audit — 2027-01-01

Beads: `Collex-2thv.14`, `Collex-2thv.15`. Baseline commit: `52b1aa994`.

## 1. Baseline Codebase & Bundle Metrics

| Metric | Baseline | Post-Fix | Notes |
|---|---:|---:|---|
| TypeScript source files (`src/`) | 2,146 | 2,146 | `npm run arch:report` |
| TypeScript physical lines (`src/`) | 260,966 | 261,005 | +39 lines from disposal helpers |
| CSS files / lines (`src/`) | 93 / 8,726 | 93 / 8,726 | `find src -name '*.css'` |
| Files exceeding 500 lines | 0 | 0 | `npm run size:check` (2,239 files checked) |
| File-level circular dependencies | 0 | 0 | `depcruise src --config .dependency-cruiser.cjs` |
| Folder-level cycles (`arch:report`) | 2 | 1 | `game, game/contracts, game/view` eliminated; `engine, engine/assets` remains |
| Layer, purity & WebGL violations | 0 | 0 | `depcruise`, `boundaries.test.ts`, OPA |
| Production JS chunks (`chunks.json`) | 182 | — | `9.63 MB` raw, `3.03 MB` gzipped (`dist/`) |

## 2. Dependency, Security & License Audit

- **Root dependencies (`package.json`)**: `61` direct packages (`34` `dependencies` + `27` `devDependencies`). `npm outdated` returned empty (all 61 packages at latest).
- **Security & provenance (`npm run security:check`)**:
  - `0` vulnerabilities in root `package-lock.json`
  - `0` vulnerabilities in `engineering/toolchain/nx/package-lock.json`
  - `361` packages with verified registry signatures (`110` with verified attestations)
  - Telemetry confirmed disabled across every configured tool
- **Lockfile footprint**: `442` locked package entries; `16` transitive package names appear at more than one version.
- **License posture**:
  - Self-hosted fonts (`@fontsource-variable/bodoni-moda@6.0.2`, `@fontsource/ibm-plex-mono@6.0.2`, `@fontsource/inter@6.0.3`, `@fontsource/noto-sans@6.0.2`): `OFL-1.1`.
  - `gsap@3.15.1`: Standard 'no charge' license (`https://gsap.com/standard-license.`), covered by the project's documented license exception.
  - `@yantra-core/sutra@1.8.0`: `AGPL-3.0` (compatible with Collex `AGPL-3.0-only`).
  - Remaining runtime libraries: `MIT`, `ISC`, `Apache-2.0`, `BSD-3-Clause`.
- **Isolated Nx toolchain (`engineering/toolchain/nx/`)**:
  - `nx@24.2.1` + `typescript@6.0.3` intentionally pinned while root uses `typescript@7.1.2`.
  - `npm --prefix engineering/toolchain/nx outdated` reports `MISSING` locally (not installed in this checkout) and `typescript` wanted `6.0.3` vs latest `7.1.2`.
- **`package.json` `overrides` review**:
  - `@donmccurdy/caporal > glob: "15.0.15"` — **still needed**: `@donmccurdy/caporal@0.0.10` declares `glob: "^10.3.3"`.
  - `skills > tar: "8.2.3"` — **within range / protective pin**: `skills@1.11.0` declares `tar: "^8.1.5"`; the override prevents drift to earlier `8.1.x`/`8.2.x` releases.
- **Stale doc pins updated**:
  - `.agents/skills/ui-input-accessibility/SKILL.md`: `@fontsource/noto-sans@6.0.1` -> `@fontsource/noto-sans@6.0.2`.
  - `.agents/skills/performance-budgets/optimization-checklist.md`: `three@0.187.0` -> `three@0.188.0`.
  - `ARCHITECTURE.md`: refreshed commit, layer/module counts, font versions, folder-cycle list, file-size check status, and `public/assets/` table.

## 3. Download Size & Sector-Pack Modularization Summary

Audit baseline transfer figures (prior to Sector-Pack modularization work):

- **Basis (core shell & shared assets)**: `~7.2 MB` High tier / `~5.2 MB` Low tier.
- **Max single place**: `projection_sanctuary` at `11.81 MB` High tier / `hub_gallery` at `6.69 MB` Low tier.
- **Full campaign (all 5 sectors / 21 places)**: `~69.4 MB` High tier / `~37.4 MB` Low tier.

Current `public/assets/` on-disk breakdown (excludes workspace metadata; compressed bytes do not represent peak VRAM):

| Directory | Files | MiB |
|---|---:|---:|
| `arsenal/` | 50 | 16.84 |
| `bosses/` | 18 | 2.64 |
| `characters/` | 39 | 7.24 |
| `devices/` | 2 | 2.05 |
| `enemies/` | 113 | 17.44 |
| `field/` | 13 | 4.06 |
| `landmarks/` | 36 | 8.26 |
| `murals/` | 20 | 4.02 |
| `patterns/` | 3 | 1.42 |
| `props/` | 41 | 3.41 |
| `sounds/` | 594 | 3.17 |
| `textures/` | 158 | 55.13 |
| `towers/` | 1 | 0.12 |
| `transmissions/` | 8 | 5.93 |

## 4. Fixes Applied in This Change

- **`src/game/contracts/reviewsEntrance.ts`**: switched `TilesetId` type import from `../view/level/tilesets` to `../../shared/tilesets`, breaking the `game -> game/contracts -> game/view -> game` folder cycle.
- **`src/game/view/actors/bossMaps.ts`**: registered `t.addEventListener('dispose', () => image.close())` on `ImageBitmap` textures (matching `src/game/view/actors/skin/maps.ts:37`).
- **`src/game/view/actors/heroFile.ts`**: cloned `packed.index` inside `heroGeometry()` and disposed temporary source GLTF scene geometries, textures (with `ImageBitmap.close()`), and materials in a `finally` block inside `body()`. Returned `HeroFigure.maps` are loaded separately via `map()` and are never touched by GLTF scene disposal.
- **`src/game/contracts/flow.ts` & `src/game/flow.ts`**: added `dispose(): void` calling `actor.stop()`. Lead wires `flow.dispose()` inside `src/game/game/index.ts`.
- **`engineering/policies/architecture.rego` & `engineering/policies/architecture_test.rego`**: added `is_shared_file`, `src/shared/` classification in `is_known_file` and `layer_for_file`, the `shared-no-outer` derived violation rule (matching `.dependency-cruiser.cjs`), and Rego unit tests.

### Items Deferred to Lead (Integration / Safety Catch)

- **`src/game/boot/index.ts` (`disposeKtx2Loader()` inside `disposeRenderer()`)**: `src/engine/assets/index.ts` does not export `disposeKtx2Loader`, and `engine/assets/ktx2.ts` is not listed in `CONTRACT_FILES` (`scripts/architecture-layers.ts`). Importing `../../engine/assets/ktx2` from `src/game/boot/index.ts` fails `tests/unit/architecture/boundaries.test.ts` deep-import rule `(f)`. Lead should re-export `disposeKtx2Loader` from `src/engine/assets/index.ts` and call it inside `disposeRenderer()`.
- **`src/sim/content/registry.ts` (`sectorStepHandlers.clear()` inside `resetContentRegistry()`)**: `flowBoss.ts`, `lateSectorFlow.ts`, and `finaleRuntime.ts` register the six built-in step handlers (`sector1`–`sector5`, `sector5:zones`) as one-time module import side-effects, and `ensureBuiltInSectorsRegistered()` does not re-register them. Clearing `sectorStepHandlers` inside `resetContentRegistry()` would silently drop built-in sector step handlers for subsequent tests in the same worker (e.g., `tests/unit/content/sectorRegistry.test.ts`). Defer until handlers are registered idempotently inside `ensureBuiltInSectorsRegistered()` or cleared via a dedicated test helper.

## 5. Follow-Up Beads

- `Collex-61s3` — **H1**: follow-up architecture / residency item.
- `Collex-u15x` — **H2**: follow-up architecture / lifecycle item.
- `Collex-uyo9` — **H3/L1**: follow-up cleanup / low-priority hygiene item.
- `Collex-pu7s` — **H4/M1**: follow-up modularization / medium-priority item.
- `Collex-ech1` — **Sector-Pack modularization**: split sector assets/bundles for smaller initial and per-sector downloads.
