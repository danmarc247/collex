# Verification: `progressive-item-archetypes`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Verify rarity color constants | `tests/unit/items/items.test.ts` | Collex-item.1 | vitest unit pass (suite passed 2026-12-22) |
| Salvage obsolete fixed-level item | `tests/unit/sim/economyLock.test.ts` | Collex-wpal | Vitest passed 2026-12-23 |
| Generate item with conditional affixes | `tests/unit/items/conditionalAffixes.test.ts` | Collex-item.3 | vitest unit pass (suite passed 2026-12-22) |

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/unit/items/conditionalAffixes.test.ts`
- `tests/unit/items/items.test.ts`
- `tests/unit/sim/economyLock.test.ts`

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
