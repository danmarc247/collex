# Proposal: Sector 01 Vertical Slice E2E Acceptance and Sign-Off (`sector1-polish-vertical-slice-e2e-and-signoff`)

## Goal
Establish comprehensive end-to-end acceptance testing, performance benchmarking gates, visual quality guards, and owner sign-off criteria for declaring Act I / Sector 01 vertical slice fully complete and ready for deployment.

## Scope
- Full-loop deterministic E2E test suite (`tests/e2e/sector1VerticalSlice.spec.ts`) validating Title → Outpost-04 → Sector 01 → Combat → Capstone Boss → Extraction loop with zero errors.
- Performance & memory gating via `window.__game.bench(60)` enforcing `p95 <= 16.6ms`, `simStepMs < 4ms`, and `drawCalls <= 300`.
- Exposure, luminance, font floor (`>= 12px`), and banned terminology quality guards across Act I UI overlays.
- Automated owner review screenshot gallery, `dist-stable/` build verification, and spec traceability sign-off (`npm run spec:trace`).

## Non-Goals
- Adding new simulation features or unapproved gameplay systems outside the vertical slice scope.
- Introducing third-party UI or testing libraries beyond existing Playwright and Vitest stack.

## AGENTS.md Compliance
- Renderer code uses only `three/webgpu`, `three/tsl`, and `three/addons/*`.
- Simulation code in `src/sim/` is deterministic, uses no wall-clock time or `Math.random()`, and imports neither `three` nor the DOM.
- Follows all strict formatting constraints and determinism contracts.
