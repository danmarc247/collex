# Verification Traceability: side-panel-fit

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Long panel at 1280x720 | `tests/browser/sidePanelFit.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/sidePanelFit.browser.test.ts` |
| Small window | `tests/browser/sidePanelFit.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/sidePanelFit.browser.test.ts` |
| Price by restock level | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Paid restock | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Not enough Scrip | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Restock price shown and refused | `tests/browser/hubServices.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/hubServices.browser.test.ts` |

## Interface scaling on 23 December 2026

The original 150% case set the text slider above its 130% ceiling.
The updated test checks the effective scale and uses the interface setting
for 150% and 200%. It waits for the fonts with motion reduced, so an animated
title cannot conceal an overlap.

At 1280 × 720, a 200% interface with 130% text placed the merchant panel
about 17 CSS pixels over the Sodium Sanctuary title. The panel now leaves
8 pixels below the wrapped title and scrolls above the dock. Compare the
[original HUD fixture](../../../../docs/engineering/media/station-260-before.png)
and the [corrected spacing](../../../../docs/engineering/media/station-260-after.png).
The images use a long panel with an empty spacer below its normal content.

Run `npm run test:browser -- sidePanelFit` and repeat with
`COLLEX_TEST_BROWSER=firefox`. Both engines passed the scale checks and a
resize to 640 × 360 and back with the title anchor disabled.

Owner review 7 on 23 December 2026 — Change approved once applied. Allow more panel width at very large text sizes.

[Decision 7 applied](../../../../docs/engineering/media/decisions/station-260.png) on 23 December. At 1280 × 720 with 260% effective scale the panel now uses about 874 px instead of 540 px. Scrolling and clearance passed in Chromium and Firefox.
