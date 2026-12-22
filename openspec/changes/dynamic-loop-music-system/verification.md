# Verification: Dynamic Loop Music System

## Scenario-to-Test Mapping

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Silent initialization with empty manifest | `tests/unit/engine/musicSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — empty manifest returns clean silent no-op across all contexts and sectors · boot without a music driver never requests loops or creates audio |
| Zero runtime overhead when disabled | `tests/unit/engine/musicSystem.test.ts` | Collex-lmux | PASS 2026-12-22 at 41582b2d — 36000 changing gameplay updates without a driver transition to tension with no context creation or network calls and under 0.05 ms per update on average. |
| Valid manifest parsing | `tests/unit/engine/musicSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — parseMusicManifest accepts valid objects and JSON strings · preserves timing, role, tension and LUFS across sectors |
| Malformed manifest rejection | `tests/unit/engine/musicSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 29809a55 — bad loop bpm reports the precise field and falls back to silence · bad loop bars reports the precise field and falls back to silence · bad loop file reports the precise field and falls back to silence · bad loop layerRole reports the precise field and falls back to silence · bad loop tensionRange reports the precise field and falls back to silence |
| Phase-locked vertical layer crossfade | Planned check in `tests/unit/audio/musicPlayer.test.ts` | Collex-lmux | Pending |
| Quantized horizontal transition | Planned check in `tests/unit/audio/musicPlayer.test.ts` | Collex-lmux | Pending |
| LRU memory budget enforcement | `tests/unit/engine/musicSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 29809a55 — switching Sector 1 -> 2 evicts Sector 1 decoded buffers and enforces LRU RAM budget · LRU keeps a recently revisited track over the second track loaded |
| Predictive prefetching and sector cleanup | Planned check in `tests/unit/audio/musicPlayer.test.ts` | Collex-lmux | Pending |
| Automatic dialog ducking | Planned check in `tests/unit/audio/musicPlayer.test.ts` | Collex-lmux | Pending |
| Debug Atlas and visibility handling | Planned check in `tests/unit/audio/musicPlayer.test.ts` | Collex-lmux | Pending |

## Original test plan

- `S-01` — Zero Placeholder Music Invariant (Silent Init) — Planned unit test (`tests/unit/audio/musicDriver.test.ts`) asserting zero allocations and silent no-op when manifest is empty.
- `S-02` — Zero Runtime Overhead — Planned performance/unit test verifying zero tick updates or audio node overhead during simulation steps when disabled.
- `S-03` — Valid Manifest Parsing — Planned unit test (`tests/unit/audio/musicSchema.test.ts`) verifying Zod schema correctly parses valid multi-sector manifests.
- `S-04` — Malformed Manifest Rejection — Planned unit test verifying invalid manifest structures throw descriptive Zod errors and fallback safely.
- `S-05` — Phase-Locked Vertical Layering — Planned integration test checking equal-power gain adjustments across tension bands on a shared transport clock.
- `S-06` — Quantized Horizontal Transition — Planned integration test verifying beat/bar-quantized crossfading and weighted pool rotation.
- `S-07` — LRU Memory Budget & Eviction — Planned unit test verifying decoded buffer LRU eviction when memory threshold (`32MB`-`64MB`) is reached.
- `S-08` — Predictive Prefetch & Sector Eviction — Planned unit test verifying Boss prefetching at `>= 75%` and immediate cleanup on Sector switch.
- `S-09` — Automatic Dialog Ducking — Planned unit test verifying `-6 dB` bus ducking during active Ink dialogue or modal overlays.
- `S-10` — Debug Atlas & Visibility Handling — Planned browser/unit test verifying `visibilitychange` pause/fade and Debug Atlas UI metrics.
