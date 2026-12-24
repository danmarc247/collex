# Verification: Dynamic Orbital Glitch Transition Variants

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Verify 14 Variants With Profiles | `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-401 | Vitest passed 2026-12-22 at 80c6db36 — defines exactly 14 distinct variants with balanced CW/CCW directions, all 8 profiles, and approved palette colors |
| Consecutive Selection Differs | `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-401 | Vitest passed 2026-12-22 at 80c6db36 — selectOrbitalGlitchVariant is deterministic, balances CW/CCW, and prevents back-to-back repeats |
| Frame Parameter Calculation | `tests/unit/engine/orbitalGlitchVariants.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Five batches of 10,000 calls reuse the supplied output. Source inspection of all eight profiles found scalar math and in-place writes only. |
| Boot Loader Rendering | `tests/browser/zoneSafety.browser.test.ts`, `tests/unit/engine/orbitalGlitchVariants.test.ts` | BD-402 | PASS 2026-12-22 at 7f7c0ad9 — Advancing the loader in Chromium updated the counter and phase. The actual canvas filled the selected variant accent and crimson with its registered profile and direction. |
| Arrival plays a variant | `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-z0d1.5 | Vitest passed 2026-12-24, working tree on 6a32afdd. `tests/e2e/new-game.spec.ts` reads the variant after a real start; it passed in the Playwright run of 2026-12-23. |
| Test Mode Bypass | `tests/unit/engine/orbitalGlitchVariants.test.ts` and `tests/unit/hud/orbitalTransitionOverlay.test.ts` | BD-403 | Vitest passed 2026-12-22 at 29809a55 — reducedMotion === true immediately bypasses motion and returns clean static frame values · bypasses immediately when ?test=1 or prefers-reduced-motion or .hud.reduced-motion is active |
| Performance & Palette Check | `tests/unit/engine/orbitalGlitchVariants.test.ts`, `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-z0d1.7 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
