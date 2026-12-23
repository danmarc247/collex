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
| Reference shot luminance falls within acceptable range | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | Outside budget on 2026-12-23 at a3b8f76e. Mean 44.47 of 255 is below 90–160. |
| Highlight clipping and shadow crushing stay below thresholds | `scripts/exposure.ts`, `tests/unit/build/exposure.test.ts` | Collex-7tlk | Outside budget on 2026-12-23 at a3b8f76e. 0.0015% highlights clipped, 14.04% shadows crushed. Shadows exceed the 2% limit. |
| Computed font size meets minimum threshold across all overlays | Planned check in `tests/unit/hud/cssFontFloor.test.ts` | Collex-sign.6 | Pending execution |
| UI text scan confirms zero occurrences of banned film-set terms | Planned check in `tests/unit/hud/strings.test.ts` | Collex-sign.6 | Pending execution |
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

The Playwright HUD vocabulary check at a3b8f76e covered four terms on
seven screens. It does not check all the terms in this proposal or scan
dialogue assets, so task 1.6 remains open.
