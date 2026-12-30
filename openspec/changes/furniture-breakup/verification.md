# Verification

| Scenario | Verification | Evidence |
|---|---|---|
| Pieces belong to their kind | `tests/unit/view/breakup/pieces.test.ts`: 13 kinds in both kit bodies and every model file, per Zone | Passed |
| Direction of the blow | `flight.test.ts` (five blows from eight sides, all kinds), `breakup.test.ts` (blow read from events) | Passed |
| Same blow, same flight | `flight.test.ts` | Passed |
| At rest on the floor | `flight.test.ts` (all kinds, six blows) | Passed |
| Inside the room | `flight.test.ts` (wall, corners, standing furniture) | Passed |
| A hall full of furniture | `flight.test.ts` (both limits) | Passed |
| Ready before the first break | `tests/browser/propsSmashView.browser.test.ts` | Passed (WebGL 2) |
| Same game | `breakup.test.ts` (300 steps with breaks, events and places compared) | Passed |
| Warning on a littered floor | `breakup.test.ts` | Passed |
| Reduced motion | `flight.test.ts` (all kinds, six blows) | Passed |
| Landing | `breakup.test.ts` | Passed |
| What the object was | `breakup.test.ts` | Passed |
