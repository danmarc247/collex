# Verification: Zero-Pop-In Dynamic Asset Streaming, Pre-Compilation & Dithered Reveal

## Scenario-to-Test Mapping

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Real byte-accurate progress reporting | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Hidden staging before visibility | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Main thread frame time protection | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Smooth dithered fade-in | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Hysteresis band stability | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| E2E network throttling verification | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |

## Original test plan

- `S-01` — 4-Tier Residency Manifest — Planned unit test — `tests/unit/streamManifest.test.ts`
- `S-02` — GPU Compilation & Texture Upload Barrier — Planned unit test / integration test — `tests/unit/streamBarrier.test.ts`
- `S-03` — Time-Sliced Frame Integration Queue — Planned unit test / benchmark — `tests/unit/streamQueue.test.ts`
- `S-04` — TSL 4x4 Bayer Dithered Reveal — Planned browser test — `tests/browser/streamReveal.spec.ts`
- `S-05` — Predictive Prefetch & Hysteresis LOD — Planned unit test — `tests/unit/streamHysteresis.test.ts`
- `S-06` — Zero-Pop-In E2E Verification Gate — Planned Playwright E2E test — `tests/e2e/streamZeroPopin.spec.ts`
