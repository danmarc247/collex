# Verification Traceability: slick-animated-hud-and-ux-overhaul

Test suites: `overlayRouting`, `motionRollCounter`, `rollingText`, `uiDenialFeedback` and `hintsAndToasts` (unit), `hudFeedback` (browser).

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay replaces or closes prior overlay without overlap | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput() |
| Backdrop click and Escape dismiss the active overlay in deterministic order | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — Escape dismisses every active overlay in one press with close audio and falls back to pause/resume · shared backdrop click and outside click dismiss active overlays and restore focus |
| Test hook and capturesInput reflect unified coordinator state | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput() |
| Dialog and conversation opens use 160-240ms expo.out reveals without stale tweens | `tests/unit/engine/gsapUiPolish.test.ts` | Collex-xrff.5 | Vitest passed 2026-12-23 at 4423d916 — reveals use 160–240 ms expo.out and kill the prior tween of the same element |
| Currency and vital counters animate smoothly toward updated store values | `tests/unit/engine/motionRollCounter.test.ts`, `tests/browser/hudFeedback.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — drives el.textContent via animateScalar (default 0.22 s expo.out) and custom formatter |
| Disabled or unaffordable button click triggers visual and audio denial feedback | `tests/unit/hud/uiDenialFeedback.test.ts`, `tests/browser/hudFeedback.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — aria-disabled button plays deny sound, sets data-denied + .is-denied + shake, and clears after 180ms |
| Hotbar and panel actions respond to visible hotkey affordances | `tests/browser/hudFeedback.browser.test.ts`, `tests/unit/hud/conversation.test.ts` | Collex-xrff.11 | Vitest passed 2026-12-23 at 4423d916 — dock keys are visible, map keys open, Escape closes, choices show their number |
| All rendered HUD and overlay text enforces a 12px minimum font floor | `tests/e2e/a11y.spec.ts` | Collex-xrff.11 | Playwright passed 2026-12-23 at cdfae738 — axe and minimum text size on eight screens at 1280 and 640 |
| Onboarding hints auto-hide and event notifications use compact toast stack | `tests/unit/hud/hintsAndToasts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — auto-hides on position delta or explicit moved=true flag · bounds mixed bark + loot/combat push notifications to <= 4 with FIFO eviction |
| Test mode and reduced motion snap counters and overlays immediately | `tests/browser/hudFeedback.browser.test.ts`, `tests/unit/engine/motionRollCounter.test.ts` | Collex-xrff.11 | Vitest passed 2026-12-23 at 4423d916 — numbers are exact at once and a refusal does not shake |
