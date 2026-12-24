# Verification Traceability: sector1-polish-vertical-slice-e2e-and-signoff

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Title to Outpost-04 transition and hub interactions | `tests/browser/sectorOneRun.browser.test.ts`, `tests/e2e/new-game.spec.ts` | Collex-vvw8.1 | Vitest passed 2026-12-24, working tree on 6a32afdd. The title step passed in Playwright on 2026-12-23 at baa735af. |
| Sector 01 combat and capstone boss extraction loop | `tests/browser/sectorOneRun.browser.test.ts` | Collex-vvw8.1 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Boss phase 1 to phase 3 choreography progression | `tests/unit/sim/bossChoreographyLive.test.ts` | Collex-vvw8.1 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Boss defeat and extraction return to Outpost-04 | `tests/unit/sim/bossPayout.test.ts`, `tests/unit/sim/sector1Gate.test.ts`, `tests/browser/sectorOneRun.browser.test.ts` | Collex-vvw8.1 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Benchmark runner executes 60 frames under combat load | `tests/e2e/sector1Bench.spec.ts` | Collex-vvw8.2 | Playwright passed 2026-12-22 at 5ceb9c46 — 60 benchmark frames render 60 combat steps against 30 enemies, verified by tick delta and draw submissions |
| Draw calls remain within budget during intense combat | `tests/e2e/sector1Bench.spec.ts`, `tests/e2e/crowd-performance.spec.ts` | Collex-vvw8.3 | Playwright passed 2026-12-23 at baa735af on WebGL 2 with the limit of 300. A graphics card counted 103 to 118 at its peak (Collex-8xyg). |
| Point light count remains stable across resolution scaling | `tests/browser/resolutionLights.browser.test.ts` | Collex-vvw8.3 | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Pooled point lights survive adaptive scaling and repeated 0.5 to 1.0 boundary checks |
| Reference shot luminance falls within acceptable range | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | PASS 2026-12-23. Mean 44.47 of 255 at a3b8f76e lies inside 35–55 under owner decision 22. |
| Highlight clipping and shadow crushing stay below thresholds | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | PASS 2026-12-23 at a3b8f76e. Highlights clipped 0.0015%, shadows crushed 14.04%. |
| Computed font size meets minimum threshold across all overlays | `tests/browser/overlayFontFloor.browser.test.ts` | Collex-vvw8.5 | PASS 2026-12-23, working tree on 0a4fdfd0. Seven overlays at 1280x720 and 3840x2160; speaker notes in conversations were 11.67 px and are fixed. |
| UI text scan confirms zero occurrences of banned film-set terms | `tests/unit/story/playerWording.test.ts` | Collex-vvw8.6 | PASS 2026-12-23, working tree on 0a4fdfd0. Exceptions with reasons are listed in the test: six story lines and the button `[START NEW TAKE]`. |
| Build verification and spec traceability checks pass with zero errors | `scripts/spec-trace-check.ts` | Collex-vvw8.9 | npm run build and npm run spec:trace passed 2026-12-22 at 80c6db36 with zero trace errors and no new regressions. |

## Reference exposure

[Production capture](../../../../docs/engineering/media/decisions/reference-hero.png)
at 1280 × 720, WebGL 2, mid quality, seed 7, reference scene. Set the
camera to `hero`, advance one frame, hide the HUD and capture `#game`.
Run `node scripts/exposure.ts docs/engineering/media/decisions/reference-hero.png`.
Mean luminance is 44.47 of 255 and 14.04 % of the pixels are crushed, inside
the limits the owner set on 23 December 2026.
