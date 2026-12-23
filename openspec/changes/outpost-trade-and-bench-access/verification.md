# Verification for outpost-trade-and-bench-access

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Gallery optics | `tests/unit/sim/outpostCommands.test.ts` ("Gallery optics"), `tests/browser/outpostServices.browser.test.ts` ("Outpost III") | Collex-8868.5 | Passed 2026-12-23. Tune, insert and extract through `step()` and by real clicks; the lens exists exactly once after each step, refusals change nothing |
| Shared command coverage | `tests/unit/sim/outpostCommands.test.ts` ("Shared command coverage"), `tests/unit/sim/hubBleach.test.ts`, `tests/browser/outpostServices.browser.test.ts` | Collex-8868.8 | Passed 2026-12-23. Every recipe and restock at II to V, invalid requests, no money, locked items, one Alloy calibration through +15 with standing only on success |
| Paradox forge | `tests/unit/sim/outpostCommands.test.ts` ("Paradox forge"), `tests/browser/outpostServices.browser.test.ts` ("Outpost V") | Collex-8868.6, Collex-8868.7 | Passed 2026-12-23. Refused at zero Friction with nothing spent; after leaving a floor without a kill (+15) it makes a Tier 6 item worth at most half the Scrip spent |

Open: task 2.5. `npm run verify` has not run for this change. Pictures are in `review/2026-12-23-outposts/`; the REVIEW jumps are `outpost-iii`, `outpost-v-closed` and `outpost-v`.
