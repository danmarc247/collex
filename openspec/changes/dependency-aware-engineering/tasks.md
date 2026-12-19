## 1. Owner Approval Checkpoint & Tool Installation
- [x] 1.1 Owner approves adding `nx@24.1.1` (MIT, devDependency) and project-local checksum-verified `opa v1.23.3` (Apache-2.0, `.tools/bin/opa`)
- [x] 1.2 Install `nx@24.1.1` without downgrading `typescript@7.1.2` and install `opa v1.23.3` via `scripts/install-opa.mjs` with SHA-256 verification (depends: 1.1)

## 2. Nx, dependency-cruiser & Vitest Dependency Recording
- [x] 2.1 Configure `nx.json` (local cache only, `BASE_PATH`/`DEVDATA_SNAPSHOT` inputs, uncached Beads/downloads) and logical `project.json` boundaries without moving source files (depends: 1.2)
- [x] 2.2 Extend `.dependency-cruiser.cjs` and add `architecture:graph` + `architecture:affected` covering `src/`, `tests/`, and `scripts/` (depends: 1.2)
- [x] 2.3 Enable `experimental.recordDependencies: true` in `vitest.config.ts` and document cold-cache, Git provider, dynamic import, and browser-pool boundaries (depends: 1.2)

## 3. OPA Rego v1 Policies, Schemas & Agent CLI
- [x] 3.1 Create `engineering/schemas/{impact-input,verification-plan}.schema.json` and `engineering/policies/{verification,architecture,dependencies,verification_test}.rego` covering all 13 acceptance scenarios (depends: 1.2)
- [x] 3.2 Implement `scripts/impact-plan.ts` with controlled command registry and wire npm scripts (`impact`, `verify:plan`, `verify:affected`, `verify:full`, `policy:check`, `policy:test`, `architecture:affected`) (depends: 2.1, 2.2, 2.3, 3.1)

## 4. Domain Experiment, Skills, CI Observation Mode & Docs
- [x] 4.1 Run and document the `RATING.stillSteps` / Entropy 5-mechanism comparative experiment in `docs/engineering/domain-dependency-experiment.md` (zero gameplay changes) (depends: 3.2)
- [x] 4.2 Update relevant `.agents/skills/` and add observation-mode impact reporting to `.github/workflows/ci.yml` while preserving mandatory gates (depends: 3.2)
- [x] 4.3 Run `npm run policy:test`, `npm run impact` across all 13 acceptance scenarios, `npm run architecture:check`, `npm test`, and `npx openspec validate dependency-aware-engineering` (depends: 4.1, 4.2)
