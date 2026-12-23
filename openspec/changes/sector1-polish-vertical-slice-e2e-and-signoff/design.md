# Design: Sector 01 Vertical Slice E2E Acceptance and Sign-Off (`sector1-polish-vertical-slice-e2e-and-signoff`)

## Applicable Skills
- `superpowers` (TDD, systematic debugging, verification before completion)
- `test-strategy` (E2E test architecture, performance benchmarking, coverage tracking)
- `look-and-lighting` (exposure, luminance, and post-processing quality standards)
- `ui-input-accessibility` (typography font floor checks, accessibility compliance)

## Architecture & Verification Components

### E2E Acceptance Test (`tests/e2e/sector1VerticalSlice.spec.ts`)
- Playwright-driven test script running with `/?test=1&seed=7&forceWebGL=1`.
- Step-by-step verification of Title screen, Outpost-04 hub navigation (`shiftIntro`, shop, stash, proving board), Sector 01 combat deployment, skill casting, and capstone boss defeat.

### Performance & Memory Benchmarks
- Automated execution of `window.__game.bench(60)` to measure simulation step execution time (`simStepMs`), frame render latency (`p95`), and WebGPU draw call counts.

### Quality & Compliance Guards
- Automated visual luminance checks (35–55 / 255 mean luminance range) and computed CSS font size validation (`>= 12px` across all 7 overlays).
- Text scan ensuring zero banned film-set terminology in Sector I UI strings.

## AGENTS.md Compliance
- Renderer code imports only from `three/webgpu`, `three/tsl`, and `three/addons/*`.
- Simulation code imports neither `three` nor the DOM and is fully deterministic.
- Zero new packages added; leverages existing `@playwright/test`, `vitest`, and Three.js r187 stack.
