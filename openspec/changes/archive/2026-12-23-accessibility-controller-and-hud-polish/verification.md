# Verification Traceability: accessibility-controller-and-hud-polish

The tests below exercise the controls, settings, rendered HUD and assistive labels.
- Playwright checks eight screens at two viewport sizes and includes a negative control.
- Chromium checks active ailments in grayscale and item shapes with a single fill colour.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Gamepad Focus Traversal | `tests/unit/engine/gamepadMapping.test.ts`, `tests/browser/hud.browser.test.ts`, `tests/e2e/menu-stack.spec.ts` | Collex-lmux | PASS 2026-12-22 at 446af0e5 — Chromium moves forward with the D-pad and back with the stick on pause, shop and bag controls. Each destination is visible with a focus outline of at least two pixels. Production controller navigation passed twice at b2023c77. |
| Rebinding Action | `tests/browser/controls.browser.test.ts`, `tests/browser/saveSettings.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — Chromium captured keyboard and controller changes and reloaded custom tables from local storage and IndexedDB |
| Contrast and Font Verification | `tests/e2e/a11y.spec.ts` | Collex-7tlk | PASS 2026-12-22 at 0f15ed5d — Axe scans and computed text size checks passed on eight screens at 1280×720 and 640×360. The negative control detected an unnamed settings button. |
| Colorblind Icon Rendering | `tests/browser/hudPolish.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 0f15ed5d — Chromium rendered three distinct active ailment glyphs in grayscale and six distinct monochrome item shapes with matching tier pip counts. |
| ARIA Announcement | `tests/unit/hud/hintsAndToasts.test.ts`, `tests/browser/storyHud.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 7a1fda91 — Notification text enters the visible polite log once across consecutive updates without moving focus. The same region carries loot and combat alerts. |

## Consolidated verification, 23 December 2026

The full `npm run verify` at `614720f0` included this implementation and passed all 104 Playwright tests (recorded in Collex-lirm). The focused regression run at `5bc1fef2` covered the scenario files above and related changes. The counts below are totals across the batch. These later checks did not rerun Playwright.

```text
Unit       Test Files 47 passed (47)   Tests 556 passed (556)
Chromium   Test Files 19 passed (19)   Tests 284 passed (284)
```
