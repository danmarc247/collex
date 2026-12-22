# Verification: Zero-Pop-In Dynamic Asset Streaming, Pre-Compilation & Dithered Reveal

## Scenario-to-Test Mapping

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Real byte-accurate progress reporting | `tests/unit/engine/streamQueue.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — getProgress reports real byte-based loading progress without fake timers |
| Hidden staging before visibility | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Main thread frame time protection | `tests/unit/engine/streamQueue.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — drainFrame stops cleanly once the 4.0 ms frame slice budget is spent |
| Smooth dithered fade-in | `tests/unit/view/ditherReveal.test.ts` and `tests/unit/view/ditherRevealLevelWiring.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 29809a55 — 4x4 Bayer formula reproduces canonical 0..15 / 16 thresholds and monotonic dissolve steps · attaches Bayer dither reveal to streamed prop materials and advances monotonically in update() · snaps streamed prop reveal immediately to 1.0 when reducedMotion is enabled initially or toggled mid-reveal |
| Hysteresis band stability | `tests/unit/engine/streamQueue.test.ts` and `tests/unit/engine/assetMemoryBudget.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — promotes low->high at <= 22 m, demotes high->low at >= 28 m, and prevents oscillation at 25 m · getStats accurately tracks countsByKind, bytesByScope, totalEvictions, and totalFreedBytes |
| E2E network throttling verification | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |

## Original test plan

- `S-01` — 4-Tier Residency Manifest — Planned unit test — `tests/unit/streamManifest.test.ts`
- `S-02` — GPU Compilation & Texture Upload Barrier — Planned unit test / integration test — `tests/unit/streamBarrier.test.ts`
- `S-03` — Time-Sliced Frame Integration Queue — Planned unit test / benchmark — `tests/unit/streamQueue.test.ts`
- `S-04` — TSL 4x4 Bayer Dithered Reveal — Planned browser test — `tests/browser/streamReveal.spec.ts`
- `S-05` — Predictive Prefetch & Hysteresis LOD — Planned unit test — `tests/unit/streamHysteresis.test.ts`
- `S-06` — Zero-Pop-In E2E Verification Gate — Planned Playwright E2E test — `tests/e2e/streamZeroPopin.spec.ts`
