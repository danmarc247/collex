# Proposal: Dependency-Aware Engineering Infrastructure (Nx + dependency-cruiser + Vitest + OPA)

## Why

As stated in [`INTENTION.md`](../../../../INTENTION.md), Collex is a personal software architecture research project exploring how multiple coding agents can reason about complex dependencies, predict behavioral impact before editing, and select verification proportional to actual impact rather than guesswork or file-count heuristics.

Today, verification is binary (`npm run verify` runs everything or an agent guesses ad-hoc subsets), static import analysis (`dependency-cruiser`) is not connected to test selection or policy decisions, Vitest does not record runtime test-module dependencies, and architectural governance rules are partly prose in skills rather than executable policies.

## What Changes

Introduce four complementary, free and open-source tools with strict single-owner boundaries (zero replacement of OpenSpec, Beads, Dolt, or Superpowers; zero production runtime dependencies):

1. **Nx (`nx@24.1.1`, MIT, devDependency)** — Minimal core integration (`nx.json` + logical `project.json` boundaries for `sim`, `engine`, `game`, `hud`, `story`, `assets`, `engineering`, `tests-unit`, `tests-browser`, `tests-e2e` without moving any source files). Local execution & local caching only (zero Nx Cloud, zero telemetry). Exposes machine-readable affected analysis (`nx show projects --affected --json`, task graph explanations).
2. **`dependency-cruiser` (`18.9.1`, MIT, already installed)** — Extended `.dependency-cruiser.cjs` + machine-readable JSON graph export (`architecture:graph`, `architecture:affected`) covering `src/`, `tests/`, and `scripts/`, distinguishing runtime vs. type-only imports, direct/transitive/reverse importers, and source-to-test paths.
3. **Vitest Dependency Recording (`vitest@5.1.2`, already installed)** — Enable `experimental.recordDependencies: true` in `vitest.config.ts` (Git change provider default) to supplement static imports with observed runtime module loads (`vitest related`, `vitest run --changed`), keeping unit/browser/e2e independent and treating missing records as safe-run.
4. **Open Policy Agent (`opa v1.23.3`, Apache-2.0, project-local checksum-verified CLI)** — Reproducible macOS/Linux installer (`scripts/install-opa.mjs` -> `.tools/bin/opa`, SHA-256 verified against official release checksums). Rego v1 policies under `engineering/policies/` (`verification.rego`, `architecture.rego`, `dependencies.rego`, `verification_test.rego`) + JSON Schemas (`engineering/schemas/`) + deterministic executor (`scripts/impact-plan.ts`) with a controlled command registry (never executing arbitrary policy strings).
5. **Agent-Facing CLI & Observation-Mode CI** — `npm run impact`, `verify:plan`, `verify:affected`, `verify:full`, `policy:check`, `policy:test`, `architecture:affected` (preserving `npm run verify` unchanged). Rolled out in CI observation mode first.
6. **Domain Dependency Experiment (`RATING.stillSteps` / Entropy)** — Documented comparative trace across static imports, Nx affected, Vitest recorded deps, OpenSpec traceability, and agent domain reasoning (zero gameplay changes).

## New Packages & Binaries (Owner Approval Checkpoint)

| Artifact | Version | License | Scope | Reason |
|---|---|---|---|---|
| `nx` | `24.1.1` | MIT | `devDependency` | Local project graph, task graph, affected analysis, local computation cache |
| `opa` | `v1.23.3` | Apache-2.0 | Project-local binary (`.tools/bin/opa`, gitignored) | Rego v1 policy evaluation & native `opa test` |

*Deferred / Not Installed:* `@nx/vitest` (pulls `@nx/eslint` peer; Collex uses Biome), `@nx/js` (TypeScript `^5.8 || ^6.0` peer conflict with `typescript@7.1.2`), Nx Cloud (paid/external), any production runtime packages.

## Compatibility & Migration Risks

- **TypeScript `7.1.2` vs. Nx `24.1.1`:** `nx@24.1.1` lists `typescript: "^5.8.0 || ^6.0.0"` as an **optional** peer dependency (`peerDependenciesMeta.typescript.optional = true`). Using minimal core `nx@24.1.1` with explicit `project.json` targets preserves `typescript@7.1.2` (`tsgo`) untouched without `--force`, `--legacy-peer-deps`, or downgrades. If npm raises a peer warning/conflict during install, we will evaluate side-by-side TS 6 compiler API isolation or halt and report before overriding anything.
- **Node.js:** Local Node `v26.15.1` / CI Node `22.20` both satisfy `nx@24.1.1`, `dependency-cruiser@18.9.1`, and `vitest@5.1.2`.
- **Cache safety:** Mutable Beads operations, external asset downloads, and side-effecting scripts remain explicitly uncached; `BASE_PATH` and `DEVDATA_SNAPSHOT` are modeled as explicit task inputs.

## Rollback Strategy

Remove `nx.json`, logical `project.json` files, `engineering/`, `scripts/install-opa.mjs`, `scripts/impact-plan.ts`, `experimental.recordDependencies` from `vitest.config.ts`, and uninstall `nx` from `devDependencies`. Existing `npm run verify`, `src/`, `tests/`, OpenSpec, and Beads remain completely unaffected.

## Out of Scope

- Gameplay, rendering, or content changes.
- Moving source files into a monorepo `packages/` layout.
- Enabling Nx Cloud, external telemetry, or persistent OPA servers/Docker/Kubernetes.
- Replacing OpenSpec, Beads, Dolt, Superpowers, or `npm run verify`.
