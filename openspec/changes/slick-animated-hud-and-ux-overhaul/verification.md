# Verification Traceability: slick-animated-hud-and-ux-overhaul

Planned test targets (created when implementation begins — see `tasks.md` 1.4 and 3.3):
- Unit suite: `overlayMachine` and HUD formatter/counter tests
- Browser suite: `slickHudUx` Chromium integration (coordinator, 12px font floor, denial feedback, roll-ups, reduced-motion parity)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay replaces or closes prior overlay without overlap | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Backdrop click and Escape dismiss the active overlay in deterministic order | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Test hook and capturesInput reflect unified coordinator state | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Dialog and conversation opens use 160-240ms expo.out reveals without stale tweens | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Currency and vital counters animate smoothly toward updated store values | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Disabled or unaffordable button click triggers visual and audio denial feedback | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Hotbar and panel actions respond to visible hotkey affordances | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| All rendered HUD and overlay text enforces a 12px minimum font floor | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Onboarding hints auto-hide and event notifications use compact toast stack | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
| Test mode and reduced motion snap counters and overlays immediately | Planned check in `tests/browser/hudPolish.browser.test.ts` | Collex-lmux | Pending implementation |
