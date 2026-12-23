# Verification for separate-finale-rewards

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Closing conversation has priority | `tests/browser/finaleRewards.browser.test.ts`, `tests/browser/worldText.browser.test.ts` | Collex-f71a.2 | PASS 2026-12-23 — Chromium WebGL 2 hid all three pickup buttons and the banner batch during dialogue. A level event cleared the queued victory and loot banners before dismissal. |
| Several rewards drop together | `tests/browser/finaleRewards.browser.test.ts` | Collex-f71a.2 | PASS 2026-12-23 — At 640×360 and 1280×720, four sampled frames showed one counted rarity banner above one victory banner. All three hit targets kept their own ID and coordinates, including when a nearby enemy appeared. [Review captures](../../../../docs/engineering/quality-gates.md#finale-rewards-on-23-december-2026). |

Owner review 18 on 23 December 2026 — Change approved once applied. Combine repeated labels above the banner, for example “3 × LEGENDARY DROP”.

Decision 18 applied. The unit test covers rewards before the boss event, mixed tiers, a distant drop and repeated dialogue frames. A single “3 × LEGENDARY DROP” row replaces three copies while the three buttons remain selectable.
