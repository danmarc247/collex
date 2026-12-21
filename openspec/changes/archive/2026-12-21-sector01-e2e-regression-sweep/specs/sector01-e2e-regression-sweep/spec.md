# Sector 0/1 Playwright E2E Regression Sweep

## ADDED Requirements

### Requirement: Full Playwright E2E suite passes with zero failures
All Playwright E2E suites (`boot.spec.ts`, `zone0-tutorial-ui.spec.ts`, `outpost04-hub-interactions.spec.ts`, `sector1-loop.spec.ts`, `sector1VerticalSlice.spec.ts`, `sector2-foundry.spec.ts`, `sector3-gallery.spec.ts`, `ui-menus-and-hud.spec.ts`) SHALL pass under `?forceWebGL=1` with zero console or uncaught page errors.

#### Scenario: Sector 0 and Sector 1 Playwright E2E suites pass cleanly
- **WHEN** `npx playwright test tests/e2e/boot.spec.ts tests/e2e/zone0-tutorial-ui.spec.ts tests/e2e/outpost04-hub-interactions.spec.ts tests/e2e/sector1VerticalSlice.spec.ts` runs
- **THEN** every test passes with 0 failures and 0 console/page errors
