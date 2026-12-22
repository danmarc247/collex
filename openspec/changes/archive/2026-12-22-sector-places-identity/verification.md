# Verification Traceability: sector-places-identity

The level view now passes its resolved tileset to the audio engine. The four later outposts and finale use their new models directly. The twelve later zones alternate between their original and new models by seed and depth.

On 22 December 2026, Chromium loaded all 17 landmarks and checked their height, spawn clearance and visibility from eight camera angles in `tests/browser/landmarks.browser.test.ts`. The shape checks in `tests/browser/modelShapes.browser.test.ts` compare the loaded geometry with the source files. The campaign playback cases in `tests/browser/audio.browser.test.ts` rendered the 17 mixes and a Sector I control through Web Audio. Both signature layers were active for each later place. The owner approved prop shapes, landmarks and ambience on 22 December 2026 after the review galleries and audio previews were supplied.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Landmark within budget | `tests/unit/content/sectorCompleteness.test.ts` | Collex-yup5 | PASSED 2026-12-21 (unit run) |
| Signature layers always sound | `tests/unit/audio/placeAmbience.test.ts` | Collex-yup5 | PASSED 2026-12-21 (unit run) |
| No rain in the White Void | `tests/unit/audio/placeAmbience.test.ts` | Collex-yup5 | PASSED 2026-12-21 (unit run) |
| Sector I unchanged | `tests/unit/audio/placeAmbience.test.ts` | Collex-yup5 | PASSED 2026-12-21 (unit run) |
| Twelve different sounds | `tests/unit/audio/sector1BossSounds.test.ts` | Collex-ytb9 | PASSED 2026-12-21 (unit run) |
| First entry of a Sector I zone | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-ytb9 | PASSED 2026-12-21 (unit run) |
| Missing file | `tests/unit/content/sectorCompleteness.test.ts` | Collex-ytb9 | PASSED 2026-12-21 (unit run) |

The asset audit for Collex-3xxq validated 221 GLBs with zero errors. All 21 place prefetch lists were checked against files on disk and the 25 MiB limit at all three quality tiers. The two hub nameplate checks and five campaign transitions through the Wet Room passed on the WebGL 2 fallback.

## Integrated verification

On 22 December 2026 the owner approved the visuals, sound and existing dialogue. The integrated asset changes on 5fc7eba8 passed `npm run verify` with 4,164 unit tests, 601 Chromium checks, 75 Playwright checks and 173 OpenSpec validations. One unit test was skipped and one marked todo. No new traceability regressions appeared. On 2dc7f098, type checking, lint, build and an additional 195 unit, 314 Chromium and 14 Playwright checks passed. Browser evidence uses the WebGL 2 fallback. See Collex-3xxq for the review galleries and performance results.
