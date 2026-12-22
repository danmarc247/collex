# Verification: Dynamic Orbital Glitch Transition Variants

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Verify 14 Variants With Profiles | `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-401 | Vitest passed 2026-12-22 at 80c6db36 — defines exactly 14 distinct variants with balanced CW/CCW directions, all 8 profiles, and approved palette colors |
| Consecutive Selection Differs | `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-401 | Vitest passed 2026-12-22 at 80c6db36 — selectOrbitalGlitchVariant is deterministic, balances CW/CCW, and prevents back-to-back repeats |
| Frame Parameter Calculation | Planned check in `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-401 | `npx vitest run verify` |
| Boot Loader Rendering | Planned check in `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-402 | `npx vitest run verify` |
| Zone Warp Execution | Planned check in `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-402 | `npx vitest run verify` |
| Test Mode Bypass | `tests/unit/engine/orbitalGlitchVariants.test.ts` and `tests/unit/hud/orbitalTransitionOverlay.test.ts` | BD-403 | Vitest passed 2026-12-22 at 29809a55 — reducedMotion === true immediately bypasses motion and returns clean static frame values · bypasses immediately when ?test=1 or prefers-reduced-motion or .hud.reduced-motion is active |
| Performance & Palette Check | Planned check in `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-404 | `npx vitest run verify` |
