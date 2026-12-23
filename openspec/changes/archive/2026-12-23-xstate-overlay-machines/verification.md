# Verification

## Plan Verification

- **Spec Traceability**: Mapped 1-to-1 against spec scenarios in `specs/xstate-overlay-machines/spec.md`.
- **Test References**: Planned unit and integration tests in `src/game/__tests__/overlayMachine.test.ts` and `src/game/__tests__/flow.test.ts`.
- **Verification Command**: `npm run verify` and `npm test`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay when another is open | `tests/unit/hud/overlayMachine.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — enforces mutual exclusion across all 7 overlays without passing through none |
| Pressing Escape with an active overlay | `tests/unit/hud/overlayMachine.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — dismisses every active overlay deterministically on ESCAPE, BACKDROP_CLICK, CLOSE, and DISMISS |
| Inspecting overlay state in tests | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput() |

## Consolidated verification, 23 December 2026

The full `npm run verify` at `614720f0` included this implementation and passed all 104 Playwright tests (recorded in Collex-lirm). The focused regression run at `5bc1fef2` covered the scenario files above and related changes. The counts below are totals across the batch. These later checks did not rerun Playwright.

```text
Unit       Test Files 47 passed (47)   Tests 556 passed (556)
Chromium   Test Files 19 passed (19)   Tests 284 passed (284)
```
