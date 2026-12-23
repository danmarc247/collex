# Verification: Sector 01 Vertical Slice Finalization

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Escape key and close buttons dismiss inventory and shop overlays | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at 4423d916 — Escape and the backdrop close every overlay in one press with the close sound |
| Outpost-04 shop transaction executes successfully | `tests/unit/economy/economy.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Buy from the merchant |
| Stimpack heals with immediate visual and audio feedback | `tests/browser/hudFeedback.browser.test.ts`, `tests/unit/audio/sounds.test.ts`, `tests/unit/rulebook/economy-stations.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at 4423d916 — a stim heals over 60 steps, has its sound, and the health number rolls |
| Readable stats and animated conversation lines | `tests/browser/outpostContracts.browser.test.ts`, `tests/browser/characterScreen.browser.test.ts`, `tests/browser/dialogueTyping.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium checked the 12 px floor in both resolutions, signed deltas and progressive grapheme display. |
| Soft shadows render without artifacts at 1024/2048px shadow map resolution | `tests/unit/engine/quality.test.ts`, `tests/unit/level/keyLight.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at c79a338c — every tier above minimal uses 1024 or 2048 with PCF edges; how clean the shadows look is the owner's judgement (task 1.9) |
| Footstep audio produces pure foley with zero synthetic blips | `tests/unit/audio/footsteps.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at c79a338c — every footstep is shaped noise without a tone and starts and ends near zero |
| Watertight ceilings and dynamic glow under WebGPU and WebGL 2 | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending |
| Playwright E2E full-run completes successfully with zero errors | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending |

## Original test plan

- Escape key and close buttons dismiss inventory and shop overlays — Zero-Friction UX and Interactions — Planned unit test / e2e test — `tests/browser/ui-overlays.test.ts`
- Outpost-04 shop transaction executes successfully — Zero-Friction UX and Interactions — Planned unit test — `tests/unit/sim-shop.test.ts`
- Stimpack heals with immediate visual and audio feedback — Zero-Friction UX and Interactions — Planned unit test — `tests/unit/sim-stim.test.ts`
- Readable stats and animated conversation lines — Zero-Friction UX and Interactions — Planned unit test / e2e test — `tests/browser/ui-accessibility.test.ts`
- Soft shadows render without artifacts at 1024/2048px shadow map resolution — Visual and Audio Finish Bar — Planned unit test / e2e test — `tests/browser/renderer-shadows.test.ts`
- Footstep audio produces pure foley with zero synthetic blips — Visual and Audio Finish Bar — Planned unit test — `tests/unit/audio-foley.test.ts`
- Watertight ceilings and dynamic glow under WebGPU and WebGL 2 — Visual and Audio Finish Bar — Planned unit test / e2e test — `tests/browser/renderer-shaders.test.ts`
- Playwright E2E full-run completes successfully with zero errors — 60 FPS Performance and E2E Completion Bar — Planned e2e test — `tests/e2e/sector1-smoke.spec.ts`
