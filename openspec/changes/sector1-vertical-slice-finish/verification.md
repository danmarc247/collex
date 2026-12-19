# Verification: Sector 01 Vertical Slice Finalization

| Scenario | Requirement | Test Type | Target File / Harness |
|---|---|---|---|
| Escape key and close buttons dismiss inventory and shop overlays | Zero-Friction UX and Interactions | Planned unit test / e2e test | `tests/browser/ui-overlays.test.ts` |
| Outpost-04 shop transaction executes successfully | Zero-Friction UX and Interactions | Planned unit test | `tests/unit/sim-shop.test.ts` |
| Stimpack heals with immediate visual and audio feedback | Zero-Friction UX and Interactions | Planned unit test | `tests/unit/sim-stim.test.ts` |
| Readable stats and animated conversation lines | Zero-Friction UX and Interactions | Planned unit test / e2e test | `tests/browser/ui-accessibility.test.ts` |
| Soft shadows render without artifacts at 1024/2048px shadow map resolution | Visual and Audio Finish Bar | Planned unit test / e2e test | `tests/browser/renderer-shadows.test.ts` |
| Footstep audio produces pure foley with zero synthetic blips | Visual and Audio Finish Bar | Planned unit test | `tests/unit/audio-foley.test.ts` |
| Watertight ceilings and dynamic glow under WebGPU and WebGL 2 | Visual and Audio Finish Bar | Planned unit test / e2e test | `tests/browser/renderer-shaders.test.ts` |
| Playwright E2E full-run completes successfully with zero errors | 60 FPS Performance and E2E Completion Bar | Planned e2e test | `tests/e2e/sector1-smoke.spec.ts` |
