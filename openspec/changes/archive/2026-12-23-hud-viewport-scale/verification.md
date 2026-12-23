# Verification for hud-viewport-scale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Worked examples | `tests/unit/hud/viewportScale.test.ts` | Collex-8r0 | PASS 2026-12-23. Five reference sizes matched. |
| Clamps | `tests/unit/hud/viewportScale.test.ts` | Collex-8r0 | PASS 2026-12-23. Lower and upper limits held. |
| Narrow window uses the smaller axis | `tests/unit/hud/viewportScale.test.ts` | Collex-8r0 | PASS 2026-12-23. Height constrained the scale. |
| Pure | `tests/unit/hud/viewportScale.test.ts` | Collex-8r0 | PASS 2026-12-23. 1,000 calls without a DOM. |
| Auto at 1920x1080 | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 1.3 scale and 18.2 px type. |
| Text size multiplies | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 1.3 at 720p. |
| Override replaces the derived part | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 1.2 scale and 16.8 px type. |
| Product clamp | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 0.7 minimum and 2.6 maximum. The smallest root text remains 12 px. |
| Resize writes once per frame | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 20 resize events produced zero style mutations. |
| Saved and restored | `tests/browser/saveSettings.browser.test.ts`, `tests/browser/hudScale.browser.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 14 choices, 1.4 persisted in local storage and IndexedDB and multiplied by 1.15. |
| Old save | `tests/browser/saveSettings.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Auto preserved existing volume. |
| Invalid value | `tests/browser/saveSettings.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 5 rejected and defaults restored. |
| Thresholds at the five sizes | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Logical thresholds and currency visibility matched. |
| Large text can trigger compact | `tests/browser/hudScale.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 1.3 triggered compact mode. |
| Weapon name does not overflow | `tests/browser/hudPolish.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Boom-Pole… fits the slot. |
| No overlap at five sizes | `tests/browser/hudPolish.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Eight regions measured at all five sizes. |
| No overlap at text sizes | `tests/browser/hudPolish.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. 0.85 and 1.3 checked at 720p. |
| The reported case | `tests/browser/hudPolish.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Place, currencies, hotbar, meters and stims remained separate. |
| Character screen at 4K | `tests/browser/characterScreen.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Width within 55–85%, no page overflow. |
| Character screen at 640x360 | `tests/browser/characterScreen.browser.test.ts` | Collex-8r0 | PASS 2026-12-23. Fits inside 624×344 with internal scrolling. |

See the [layout captures and reproduction steps](../../../../docs/engineering/quality-gates.md#hud-viewport-scale).

Owner review 1 on 23 December 2026 — Change approved once applied. Preserve small screens and enlarge the dock and its text at 4K.

[Decision 1 applied](../../../../docs/engineering/media/decisions/hud-3840.png) on 23 December. The dock and all of its hit areas scale at 2880 × 1620 and above, reaching 1.9× at Auto on 3840 × 2160.
