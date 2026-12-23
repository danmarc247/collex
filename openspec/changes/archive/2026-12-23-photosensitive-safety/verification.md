# Verification for photosensitive-safety

The full verification at `0f35a5c4` on 23 December 2026 passed 5,011 unit,
872 Chromium and 104 end-to-end tests. Both first-start notice cases passed.
Owner review of calmer flicker and the post-approval rerun are outstanding.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Setting on | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | Collex-lmux | PASS 2026-12-22 at 1952c81a — The screen handler kept explosion flash at 0.15 with zero freeze and shake. |
| Reduce flashing on | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Test mode | `tests/browser/reducedMotion.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 1ba5266d — With test=1 and no HUD reduction class, a critical hit restored all three scale axes immediately and scheduled zero tweens. |
| Every flicker kind | `tests/unit/engine/flicker.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — steady never completes four flashes in a rolling second · buzz never completes four flashes in a rolling second · dying never completes four flashes in a rolling second · strobe never completes four flashes in a rolling second · pulse never completes four flashes in a rolling second |
| Still deterministic | `tests/unit/engine/flicker.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — ballast cues coincide with deterministic dark-to-lit transitions |
| Hit every step | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Hit every step: 120 hits in 2 seconds start at most 6 flashes, 3 in any second |
| Hit and explosion | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Setting on in the outpost | `tests/browser/levelView.browser.test.ts`, `tests/unit/engine/reduceFlashing.test.ts` | Collex-v3ni.7 | PASS 2026-12-23. In Chromium the mounted outpost ran 600 view updates. Every light and ceiling tube stayed within 10% of full brightness change in every rolling 60-tick window. |
| Zone transition | `tests/unit/game/levelViews.test.ts`, `tests/browser/zoneSafety.browser.test.ts`, `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-lmux | PASS 2026-12-22 at 7f7c0ad9 — Travelling into Zone 0 kept shader fade at zero without orbital playback. Chromium verified an opacity fade with no pulse or moving scanline and normal animations on the following unrestricted trip. |
| Applies at once | `tests/browser/levelView.browser.test.ts`, `tests/unit/engine/reduceFlashing.test.ts` | Collex-v3ni.7 | PASS 2026-12-23. The live settings intent switched the mounted outpost to calm flicker on the next animation frame and back to normal after clearing the setting. |
| First start | `tests/e2e/flash-notice.spec.ts` | Collex-nn7k | PASS 2026-12-23 — Chromium WebGL 2. The notice appeared before the intro loader or renderer initialized. |
| Second start | `tests/e2e/flash-notice.spec.ts` | Collex-nn7k | PASS 2026-12-23 — Chromium WebGL 2. After confirmation and reload, the roster appeared with no repeat notice. |
