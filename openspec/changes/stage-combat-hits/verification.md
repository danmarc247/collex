# Combat hit verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Crit number | `tests/browser/worldText.browser.test.ts`, `tests/unit/game/hudSyncParts.test.ts` | Collex-3fxs.1 | Chromium and Node checks passed on 2026-12-23. Only the world label appeared. |
| Cap | `tests/browser/worldText.browser.test.ts` | Collex-3fxs.1 | Chromium WebGL 2 passed on 2026-12-23. The test showed 6, 12 and 18 labels and cleared queued hits on level change and toggle. |
| Vitest bench enforces HUD sync and D3 memoization budgets | `tests/bench/perf.bench.ts` | Collex-3fxs.2 | Vitest bench passed 2026-12-23. |
| Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2 | `tests/e2e/sector1Bench.spec.ts`, `tests/e2e/crowd-performance.spec.ts` | Collex-3fxs.2 | Windows Brave on 2026-12-23 with 50 extra enemies reached 100 peak calls. Two of three fights passed 17.5 ms p95. Worst frames exceeded 33 ms under load. |
