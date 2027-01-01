# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy blow | `tests/unit/sim/heavyBlow.test.ts`: 18 % at once is critical, 17 % is not; the event of a real hit names what did it | Collex-yjfy.1 | Passed 2026-12-30 |
| Burning | `tests/unit/sim/heavyBlow.test.ts`: damage over time counts only when it crosses the brink | Collex-yjfy.1 | Passed 2026-12-30 |
| Seven kinds | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
| Length | `tests/unit/engine/pictureBreak.test.ts`: each disturbance lasts half a second to a second and leaves nothing behind | Collex-yjfy.3 | Passed 2026-12-30 |
| Seven sounds | `tests/unit/audio/heavyHitSounds.test.ts`: each of the seven kinds has its own cue, and the plain hit still sounds with it | Collex-yjfy.4 | Passed 2026-12-30 |
| Sounds in a row | `tests/unit/audio/heavyHitSounds.test.ts`: picture and sound start together: at most one every 1.5 seconds | Collex-yjfy.4 | Passed 2026-12-30 |
| Hits in a row | `tests/unit/engine/pictureBreak.test.ts`: six seconds of critical hits start at most four | Collex-yjfy.3 | Passed 2026-12-30 |
| Warning during a disturbance | `tests/unit/engine/pictureBreak.test.ts`: after a quarter second at most a quarter of the displacement is left | Collex-yjfy.3 | Passed 2026-12-30 |
| No flash | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
| Calm settings | `tests/unit/engine/pictureBreak.test.ts`: calm settings show a still rim, off shows nothing, half is half | Collex-yjfy.3 | Passed 2026-12-30 |
| At rest | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
| Heavy hit | `tests/browser/woundEdge.browser.test.ts`: less than 20 % of the picture is red and the middle 56 % is unchanged, on a dark and on a white floor; film `review/2026-12-30/boss-entrance/red-before-after.mp4` | Collex-yjfy.3 | Passed 2026-12-30 |
| Hits in every step | `tests/unit/engine/woundEdge.test.ts`: at most one start in 1.05 s | Collex-yjfy.3 | Passed 2026-12-30 |
| Same fight | `tests/unit/sim/sameFight.test.ts`: a recorded fight with heavy blows, replayed with the screen disturbed and without | Collex-yjfy.3 | Passed 2026-12-30 |

## 1 January 2027 — heavy-hits

The REVIEW loop runs a blow, shockwave, beam, shot, explosion, hazard and ailment in sequence every two seconds. See review/2026-12-30/screen-break/overview.png and the individual frames in that directory. The warning test in tests/unit/engine/pictureBreak.test.ts samples every 10 ms from 250 ms and limits every displacement to a quarter of peak.

Measured in Windows Brave WebGPU at 1920 × 1080 with a temporary build exposing the review jump to the fixed step benchmark. After 60 warm frames, 900 frames cover a full cycle. Mid averaged 5.13 ms, p95 4.7 ms, worst 246 ms. High averaged 5.39 ms, p95 5.8 ms, worst 247.6 ms. Long outliers skew the means. This is the whole scene including the effect.

A second cycle averaged 5.02 ms on mid and 5.30 ms on high with worst frames of 180.9 and 250.4 ms respectively. The long tail reproduced.
