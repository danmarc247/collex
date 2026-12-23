# Verification for ui-size-scale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Tokens follow the interface scale | `tests/browser/dialogSizes.browser.test.ts` | Collex-oyn4.2 | PASS (2026-12-23, 0edb37be) 12 px at 1280x720 and 22.8 px at 3840x2160 |
| Text floor | `tests/browser/dialogSizes.browser.test.ts`, `tests/unit/game/sizeScale.test.ts` | Collex-oyn4.2 | PASS (2026-12-23, 0edb37be) Smallest text token is 12 px at 640x360 |
| Raw spacing is rejected | `tests/unit/game/sizeScale.test.ts` | Collex-oyn4.6 | PASS (2026-12-23, 0edb37be) The check found two negative margins left by the migration |
| Same line length at 4K | `tests/browser/dialogSizes.browser.test.ts` | Collex-oyn4.7 | PASS (2026-12-23, 0edb37be) Eight dialogs at three sizes |
| Every dialog stays inside the window | `tests/browser/dialogSizes.browser.test.ts` | Collex-oyn4.7 | PASS (2026-12-23, 0edb37be) Eight dialogs at four sizes |
| Buttons at each size | `tests/browser/dialogSizes.browser.test.ts` | Collex-oyn4.7 | PASS (2026-12-23, 0edb37be) Eight dialogs at four sizes |

The owner can compare the result through Debug, REVIEW, Collex-8zjd. Pictures before and after are in `docs/engineering/media/decisions/sizes-*.png`.

Full verification (2026-12-23, f1d76ab7): type check, lint, architecture, unit, browser, build, OpenSpec and trace checks passed. Playwright passed 105 of 105 on a clean copy.
