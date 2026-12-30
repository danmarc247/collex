# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy blow | `tests/unit/sim/heavyBlow.test.ts`: 18 % at once is critical, 17 % is not; the event of a real hit names what did it | Collex-yjfy.1 | Passed 2026-12-30 |
| Burning | `tests/unit/sim/heavyBlow.test.ts`: damage over time counts only when it crosses the brink | Collex-yjfy.1 | Passed 2026-12-30 |
| Same fight | Planned | open | Open |
| Seven kinds | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
| Length | `tests/unit/engine/pictureBreak.test.ts`: each disturbance lasts half a second to a second and leaves nothing behind | Collex-yjfy.3 | Passed 2026-12-30 |
| Hits in a row | `tests/unit/engine/pictureBreak.test.ts`: six seconds of critical hits start at most four | Collex-yjfy.3 | Passed 2026-12-30 |
| Warning during a disturbance | `tests/unit/engine/pictureBreak.test.ts`: after a quarter second at most a quarter of the displacement is left | Collex-yjfy.3 | Passed 2026-12-30 |
| No flash | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
| Calm settings | `tests/unit/engine/pictureBreak.test.ts`: calm settings show a still rim, off shows nothing, half is half | Collex-yjfy.3 | Passed 2026-12-30 |
| At rest | `tests/browser/pictureBreak.browser.test.ts`: seven disturbances | Collex-yjfy.2 | Passed 2026-12-30 |
