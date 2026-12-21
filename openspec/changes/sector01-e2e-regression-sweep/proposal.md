# Proposal: Sector 0/1 Playwright E2E Regression Sweep

## Why

The full `npm run e2e` suite currently has 6 failing pre-existing Playwright assertions across 4 Sector 0/1 spec files (`boot.spec.ts` ×2, `outpost04-hub-interactions.spec.ts` ×1, `sector1VerticalSlice.spec.ts` ×1, `zone0-tutorial-ui.spec.ts` ×2), while Sector 2 (`sector2-foundry.spec.ts` 6/6) and UI Menus (`ui-menus-and-hud.spec.ts` 5/5) pass. Restoring 100% green `npm run e2e` makes full-suite CI and regression gating trustworthy again.

## What Changes

1. **Diagnose & Fix `tests/e2e/boot.spec.ts` (2 failures):** Resolve stale selectors or deterministic combat kill-count thresholds without weakening real boot/determinism assertions.
2. **Diagnose & Fix `tests/e2e/zone0-tutorial-ui.spec.ts` (2 failures):** Align Zone 0 tutorial UI assertions with the new unified `[I]`/`[C]` sheet and HUD markup (or fix any real regression in Zone 0 boot/pickup flow).
3. **Diagnose & Fix `tests/e2e/outpost04-hub-interactions.spec.ts` (1 failure) & `tests/e2e/sector1VerticalSlice.spec.ts` (1 failure):** Resolve any real HUD/interaction regression or updated unified-sheet selector so all Sector 0/1 E2E specs pass reliably under `?forceWebGL=1`.
