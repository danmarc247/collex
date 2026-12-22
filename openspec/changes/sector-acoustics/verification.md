# Sector acoustics verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| An action travels through the campaign | `tests/unit/audio/sectorAcoustics.test.ts` | Collex-6fl1 | PASSED 2026-12-22 (unit run) |
| A player travels with a warmed cache | `tests/browser/audio.browser.test.ts` | Collex-6fl1 | PASSED 2026-12-22 (browser run) |
| Warnings and menus | `tests/unit/audio/sectorAcoustics.test.ts` | Collex-6fl1 | PASSED 2026-12-22 (unit run) |

The owner approved the stronger second mix on 22 December 2026. The review reel is `review/2026-12-22-sector-sounds-v2/campaign.wav`. Chromium rendered all 269 event-routed sounds. Each of the 46 localized cues produced 21 distinct responses across the campaign, covering 966 combinations.

The isolated change on aabcdafa passed `npm run verify` with 4,176 unit tests, 604 browser tests, 74 end-to-end tests and 175 OpenSpec validations. One unit test was skipped and one marked todo. On 3798560f, type checking, architecture checks, 105 audio unit tests and 27 browser audio tests passed with the same patch.
