# Verification Traceability: slick-animated-hud-and-ux-overhaul

Planned test targets (created when implementation begins — see `tasks.md` 1.4 and 3.3):
- Unit suite: `overlayMachine` and HUD formatter/counter tests
- Browser suite: `slickHudUx` Chromium integration (coordinator, 12px font floor, denial feedback, roll-ups, reduced-motion parity)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay replaces or closes prior overlay without overlap | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput() |
| Backdrop click and Escape dismiss the active overlay in deterministic order | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Pending — Confirm focus returns to the connected opener. Related check at 80c6db36 — Escape dismisses every active overlay in one press with close audio and falls back to pause/resume · shared backdrop click and outside click dismiss active overlays and restore focus |
| Test hook and capturesInput reflect unified coordinator state | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput() |
| Dialog and conversation opens use 160-240ms expo.out reveals without stale tweens | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Currency and vital counters animate smoothly toward updated store values | `tests/unit/engine/motionRollCounter.test.ts` | Collex-lmux | Pending — Verify the HUD and simulation remain unchanged while counters animate. Related check at 80c6db36 — drives el.textContent via animateScalar (default 0.22 s expo.out) and custom formatter |
| Disabled or unaffordable button click triggers visual and audio denial feedback | `tests/unit/hud/uiDenialFeedback.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — aria-disabled button plays deny sound, sets data-denied + .is-denied + shake, and clears after 180ms |
| Hotbar and panel actions respond to visible hotkey affordances | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| All rendered HUD and overlay text enforces a 12px minimum font floor | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Onboarding hints auto-hide and event notifications use compact toast stack | `tests/unit/hud/hintsAndToasts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — auto-hides on position delta or explicit moved=true flag · bounds mixed bark + loot/combat push notifications to <= 4 with FIFO eviction |
| Test mode and reduced motion snap counters and overlays immediately | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
