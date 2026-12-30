# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pieces belong to their kind | `tests/unit/view/breakup/pieces.test.ts` | Collex-0xws.1 | Passed 2026-12-30 |
| Direction of the blow | `tests/unit/view/breakup/flight.test.ts`, `tests/unit/view/breakup/breakup.test.ts` (five blows from eight sides, all kinds), `breakup.test.ts` (blow read from events) | Collex-0xws.3 | Passed 2026-12-30 |
| Same blow, same flight | `tests/unit/view/breakup/flight.test.ts` | Collex-0xws.3 | Passed 2026-12-30 |
| At rest on the floor | `tests/unit/view/breakup/flight.test.ts` (all kinds, six blows) | Collex-0xws.2 | Passed 2026-12-30 |
| Inside the room | `tests/unit/view/breakup/flight.test.ts` (wall, corners, standing furniture) | Collex-0xws.2 | Passed 2026-12-30 |
| A hall full of furniture | `tests/unit/view/breakup/flight.test.ts` (both limits) | Collex-0xws.2 | Passed 2026-12-30 |
| Ready before the first break | `tests/browser/propsSmashView.browser.test.ts` | Collex-0xws.1 | Passed 2026-12-30 (WebGL 2) |
| Same game | `tests/unit/view/breakup/breakup.test.ts` (300 steps with breaks, events and places compared) | Collex-0xws.2 | Passed 2026-12-30 |
| Warning on a littered floor | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.2 | Passed 2026-12-30 |
| Reduced motion | `tests/unit/view/breakup/flight.test.ts` (all kinds, six blows) | Collex-0xws.2 | Passed 2026-12-30 |
| Landing | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.5 | Passed 2026-12-30 |
| What the object was | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.4 | Passed 2026-12-30 |
