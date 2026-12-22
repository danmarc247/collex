# Verification Traceability: accessibility-controller-and-hud-polish

Planned test targets (created when implementation begins):
- Unit suite: `accessibilityInput.test.ts` (gamepad focus, rebinding persistence, ARIA attributes)
- Browser suite: `accessibilityAxe.browser.test.ts` (WCAG AA contrast, >=12px text floor, colorblind icons)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Gamepad Focus Traversal | Planned check in `tests/unit/engine/gamepadMapping.test.ts` | Collex-lmux | Pending implementation |
| Rebinding Action | `tests/browser/controls.browser.test.ts`, `tests/browser/saveSettings.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — Chromium captured keyboard and controller changes and reloaded custom tables from local storage and IndexedDB |
| Contrast and Font Verification | Planned check in `tests/unit/engine/gamepadMapping.test.ts` | Collex-lmux | Pending implementation |
| Colorblind Icon Rendering | Planned check in `tests/unit/engine/gamepadMapping.test.ts` | Collex-lmux | Pending implementation |
| ARIA Announcement | `tests/unit/hud/hintsAndToasts.test.ts`, `tests/browser/storyHud.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 7a1fda91 — Notification text enters the visible polite log once across consecutive updates without moving focus. The same region carries loot and combat alerts. |
