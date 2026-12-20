# Verification: Dynamic Loop Music System

## Scenario-to-Test Mapping

| Scenario ID | Requirement | Planned Test / Verification Method |
|---|---|---|
| `S-01` | Zero Placeholder Music Invariant (Silent Init) | Planned unit test (`tests/unit/audio/musicDriver.test.ts`) asserting zero allocations and silent no-op when manifest is empty. |
| `S-02` | Zero Runtime Overhead | Planned performance/unit test verifying zero tick updates or audio node overhead during simulation steps when disabled. |
| `S-03` | Valid Manifest Parsing | Planned unit test (`tests/unit/audio/musicSchema.test.ts`) verifying Zod schema correctly parses valid multi-installment manifests. |
| `S-04` | Malformed Manifest Rejection | Planned unit test verifying invalid manifest structures throw descriptive Zod errors and fallback safely. |
| `S-05` | Phase-Locked Vertical Layering | Planned integration test checking equal-power gain adjustments across tension bands on a shared transport clock. |
| `S-06` | Quantized Horizontal Transition | Planned integration test verifying beat/bar-quantized crossfading and weighted pool rotation. |
| `S-07` | LRU Memory Budget & Eviction | Planned unit test verifying decoded buffer LRU eviction when memory threshold (`32MB`-`64MB`) is reached. |
| `S-08` | Predictive Prefetch & Installment Eviction | Planned unit test verifying Boss prefetching at `>= 75%` and immediate cleanup on Installment switch. |
| `S-09` | Automatic Dialog Ducking | Planned unit test verifying `-6 dB` bus ducking during active Ink dialogue or modal overlays. |
| `S-10` | Debug Atlas & Visibility Handling | Planned browser/unit test verifying `visibilitychange` pause/fade and Debug Atlas UI metrics. |
