# Verification: hits-and-bosses-stay-visible

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Struck on white | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-jymz | Vitest Chromium passed 2026-12-24 on WebGL 2: hero, four kinds of enemies and the boss of the Zone |
| Struck on dark | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-jymz | Vitest Chromium passed 2026-12-24 on WebGL 2 |
| Colour split on white | `tests/unit/actors/hitSplit.test.ts` | Collex-jymz | Vitest passed 2026-12-24; value chosen from pictures of one moment at 1, 0.5, 0.25 and 0.1 |
| Hero struck with reduced flashing | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-jymz | Vitest Chromium passed 2026-12-24 on WebGL 2, in White Void and Corroded Noir |
| Boss behind the bar | `tests/browser/bossBarCover.browser.test.ts`, `tests/unit/game/bossBox.test.ts` | Collex-tklu | Vitest and Vitest Chromium passed 2026-12-24 |
| Readable over white | `tests/browser/bossBarCover.browser.test.ts` | Collex-tklu | Vitest Chromium passed 2026-12-24: every text at least 4.5 to 1 against a white page |
| No layout reads | `tests/browser/bossBarCover.browser.test.ts` | Collex-tklu | Vitest Chromium passed 2026-12-24 |

Pictures from the running game: `review/2026-12-24-bosses/white_*.png`. REVIEW jump: `white-boss-fight`, opened in a production build on WebGL 2 on 2026-12-24. Not covered: WebGPU, and the look has not been seen by the owner.
