# Verification: `bigger-sectors`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Tenement is larger | `tests/unit/level/biggerSectors.test.ts` | Collex-big.1 | vitest 9/9 pass (suite passed 2026-12-22) |
| Schema accepts the larger size | `tests/unit/level/biggerSectors.test.ts` | Collex-big.2 | vitest 9/9 pass (suite passed 2026-12-22) |
| Stacks grow to the capped side | Planned check in `tests/unit/level/biggerSectors.test.ts` | Collex-uuz | Pending |
| Room count follows area | `tests/unit/level/biggerSectors.test.ts` | Collex-big.4 | vitest 9/9 pass (suite passed 2026-12-22) |
| Still valid | `tests/unit/level/biggerSectors.test.ts` | Collex-big.5 | Vitest passed 2026-12-22 |
| Density kept | `tests/unit/level/biggerSectors.test.ts` | Collex-big.6 | vitest 9/9 pass (suite passed 2026-12-22) |
| Frame budgets | `tests/unit/level/biggerSectors.test.ts` | Collex-big.7 | vitest 9/9 pass (suite passed 2026-12-22) |
| Step budget | `tests/unit/level/biggerSectors.test.ts` | Collex-big.8 | vitest 9/9 pass (suite passed 2026-12-22) |

## Additional checks outside the current scenarios

- Stacks still grow with depth — `tests/unit/level/biggerSectors.test.ts` — Collex-big.3 — vitest 9/9 pass
