# Verification for growing-sectors

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First sector is the smallest | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Foundry is larger | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Stacks stop growing at the cap | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Three zones in order | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Stacks reach the cap and stay there | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Never more than the cap | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 |
| Not thinner than Build 136 | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 at 80c6db36 — Not thinner than Build 136 (97 % of the theme density, or 600 spawns) |
| Deep floors are not thinner | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 at 80c6db36 — Deep floors are not thinner (within 8 %) |
| Opening packs stay small | `tests/unit/level/growingSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 at 80c6db36 — Opening packs stay small (Tenement Row, seeds 1 to 40) |
| A new character survives first contact | `tests/e2e/boot.spec.ts` | Collex-7tlk | PASS 2026-12-22 at 563b372d — Production WebGL 2 seed 7 tenement hunt passed unchanged with at least three kills, painted cells and the frame budget. |
| Still valid | `tests/unit/level/biggerSectors.test.ts` | Collex-164 | Vitest passed 2026-12-22 at 80c6db36 — Still valid: 300 tenement seeds pass validation on the first attempt · Still valid: 300 foundry seeds pass validation on the first attempt · Still valid: 300 stacks seeds pass validation on the first attempt |
