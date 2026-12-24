# Verification for zone-points-of-interest

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Off the path | `tests/unit/level/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — every floor of both trial Zones holds one point on 100 seeds |
| In plain sight | `tests/unit/level/pointsOfInterest.test.ts` | Collex-fsdt.2 | Vitest passed 2026-12-24 (working tree on 170794d1) — at most 2 % of the signs behind a wall on 100 seeds; the same test fails with the earlier placement |
| Trial Zones only | `tests/unit/level/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — every other Zone keeps its floors unchanged on 100 seeds |
| Optional | `tests/unit/sim/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — a floor with an untouched offer opens its exit as usual |
| Guards dead | `tests/unit/sim/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — the store opens with the last guard and drops one item and one stim · a store pays once per Zone run |
| Take it | `tests/unit/sim/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — item in the bag, Friction +10, one elite pack awake within 12 m, in both trial Zones |
| Leave it | `tests/unit/sim/pointsOfInterest.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f) — walking up to the offer and away wakes nothing and costs nothing |
| Walk past | `tests/unit/sim/pointsOfInterest.test.ts` and `tests/browser/pointOfInterest.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-24 (working tree on bd878a8f), unit and Chromium — the point is noticed at 15 m and stays noticed · the map shows a marker for each kind and a grey cross once used |

Real game (production build, WebGL 2, headless Chromium, 24 Dec 2026): pictures of both REVIEW jumps in `review/2026-12-24-points/`. The guard arrows were too pale and now have a picture test in `tests/browser/pointOfInterest.browser.test.ts`.

Owner sign-off recorded on 24 December 2026 for both trial Zones (Collex-fsdt.8). No individual playthrough measurements were supplied. The trial remains limited to Subdeck Media and Cyanotype Vault. Hardware WebGPU remains unverified.
