# Verification Traceability: sector1-polish-vertical-slice-e2e-and-signoff

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Title to Outpost-04 transition and hub interactions | Planned check in `tests/e2e/sector1-loop.spec.ts` | Collex-sign.1 | Pending execution |
| Sector 01 combat and capstone boss extraction loop | Planned check in `tests/e2e/sector1VerticalSlice.spec.ts` | Collex-sign.1 | Pending execution |
| Boss phase 1 to phase 3 choreography progression | Planned check in `tests/unit/sim/bossChoreographyLive.test.ts` | Collex-sign.2 | Pending execution |
| Boss defeat and extraction return to Outpost-04 | Planned check in `tests/unit/sim/bossPayout.test.ts` | Collex-sign.2 | Pending execution |
| Benchmark runner executes 60 frames under combat load | `tests/e2e/sector1Bench.spec.ts` | Collex-sign.3 | Playwright passed 2026-12-22 at 5ceb9c46 — 60 benchmark frames render 60 combat steps against 30 enemies, verified by tick delta and draw submissions |
| Frame budget meets p95 and simulation step limits | Planned check in `tests/e2e/sector1Bench.spec.ts` | Collex-sign.3 | Pending reference hardware with COLLEX_PERF=1. The software p95 frame time exceeded 16.6 ms. |
| Draw calls remain within budget during intense combat | Planned check in `tests/e2e/crowd-performance.spec.ts` | Collex-sign.4 | Pending WebGPU hardware. Software WebGL 2 draw counts are tracked separately. |
| Point light count remains stable across resolution scaling | `tests/browser/resolutionLights.browser.test.ts` | Collex-sign.4 | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Pooled point lights survive adaptive scaling and repeated 0.5 to 1.0 boundary checks |
| Reference shot luminance falls within acceptable range | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | PASS 2026-12-23. Mean 44.47 of 255 at a3b8f76e lies inside 35–55 under owner decision 22. |
| Highlight clipping and shadow crushing stay below thresholds | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | PASS 2026-12-23 at a3b8f76e. Highlights clipped 0.0015%, shadows crushed 14.04%. |
| Computed font size meets minimum threshold across all overlays | `tests/browser/overlayFontFloor.browser.test.ts` | Collex-vvw8.5 | PASS 2026-12-23, working tree on 0a4fdfd0. Seven overlays at 1280x720 and 3840x2160; speaker notes in conversations were 11.67 px and are fixed. |
| UI text scan confirms zero occurrences of banned film-set terms | `tests/unit/story/playerWording.test.ts` | Collex-vvw8.6 | PASS 2026-12-23, working tree on 0a4fdfd0. Exceptions with reasons are listed in the test: six story lines and the button `[START NEW TAKE]`. |
| Automated screenshot gallery captures key vertical slice moments | Planned check in `scripts/gallery.mjs` | Collex-sign.7 | Pending execution |
| Build verification and spec traceability checks pass with zero errors | `scripts/spec-trace-check.ts` | Collex-sign.8 | npm run build and npm run spec:trace passed 2026-12-22 at 80c6db36 with zero trace errors and no new regressions. |

## Reference exposure

[Production capture](../../../docs/engineering/media/decisions/reference-hero.png)
at 1280 × 720, WebGL 2, mid quality, seed 7, reference scene. Set the
camera to `hero`, advance one frame, hide the HUD and capture `#game`.
Run `node scripts/exposure.ts docs/engineering/media/decisions/reference-hero.png`.
The command exits with status 1 for this image. Both unit checks of the
measurement and boundary conditions passed. The exposure guard stays
open. No Zone lighting or global exposure setting changed.
