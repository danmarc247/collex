# Design: Sim Internal Decoupling, Monolith Split (`flow.ts`) & Barrel Discipline

- Preserve 100% of public exports from `src/sim/systems/flow.ts` via re-exports during the split so existing callers and tests need zero churn.
- Re-export all item types from `src/sim/items/index.ts` and level schemas from `src/sim/level/index.ts`, then codemod deep imports across `src/`.
- Verify `scripts/arch-report.mjs` shows `flow.ts < 500` lines, deep imports reduced by `>= 70%`, and `npm run architecture:check` at 0 violations.
