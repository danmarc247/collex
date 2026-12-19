# Verification Traceability: slick-animated-hud-and-ux-overhaul

Planned test targets (created when implementation begins — see `tasks.md` 1.4 and 3.3):
- Unit suite: `overlayMachine` and HUD formatter/counter tests
- Browser suite: `slickHudUx` Chromium integration (coordinator, 12px font floor, denial feedback, roll-ups, reduced-motion parity)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening an overlay replaces or closes prior overlay without overlap | Planned unit test (overlayMachine) | TBD | Pending implementation |
| Backdrop click and Escape dismiss the active overlay in deterministic order | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Test hook and capturesInput reflect unified coordinator state | Planned unit test (overlayMachine) | TBD | Pending implementation |
| Dialog and conversation opens use 160-240ms expo.out reveals without stale tweens | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Currency and vital counters animate smoothly toward updated store values | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Disabled or unaffordable button click triggers visual and audio denial feedback | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Hotbar and panel actions respond to visible hotkey affordances | Planned browser test (slickHudUx) | TBD | Pending implementation |
| All rendered HUD and overlay text enforces a 12px minimum font floor | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Onboarding hints auto-hide and event notifications use compact toast stack | Planned browser test (slickHudUx) | TBD | Pending implementation |
| Test mode and reduced motion snap counters and overlays immediately | Planned browser test (slickHudUx) | TBD | Pending implementation |
