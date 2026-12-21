# Design: Sector 0/1 Playwright E2E Regression Sweep

- Reproduce each of the 6 failures locally with `npx playwright test` against `?forceWebGL=1`.
- For each failure, classify root cause: (a) genuine runtime/UI regression → fix in `src/`, or (b) outdated E2E selector from the unified `[C]`/`[I]` sheet / tabbed Options / new HUD markup → update selector cleanly while preserving the exact user-facing behavioral assertion.
- Confirm full `npm run e2e` exits 0 with 0 failures and 0 console/page errors.
