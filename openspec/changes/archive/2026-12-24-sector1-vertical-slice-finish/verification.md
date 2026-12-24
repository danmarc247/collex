# Verification: Sector 01 Vertical Slice Finalization

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Escape key and close buttons dismiss inventory and shop overlays | `tests/unit/hud/overlayRouting.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at 4423d916 — Escape and the backdrop close every overlay in one press with the close sound |
| Outpost-04 shop transaction executes successfully | `tests/unit/economy/economy.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Buy from the merchant |
| Stimpack heals with immediate visual and audio feedback | `tests/browser/hudFeedback.browser.test.ts`, `tests/unit/audio/sounds.test.ts`, `tests/unit/rulebook/economy-stations.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at 4423d916 — a stim heals over 60 steps, has its sound, and the health number rolls |
| Readable stats and animated conversation lines | `tests/browser/outpostContracts.browser.test.ts`, `tests/browser/characterScreen.browser.test.ts`, `tests/browser/dialogueTyping.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium checked the 12 px floor in both resolutions, signed deltas and progressive grapheme display. |
| Soft shadows render without artifacts at 1024/2048px shadow map resolution | `tests/unit/engine/quality.test.ts`, `tests/unit/level/keyLight.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at c79a338c — every tier above minimal uses 1024 or 2048 with PCF edges; how clean the shadows look is the owner's judgement |
| Footstep audio produces pure foley with zero synthetic blips | `tests/unit/audio/footsteps.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at c79a338c — every footstep is shaped noise without a tone and starts and ends near zero |
| Black outside the floor and glow on both renderers | `tests/browser/voidBlack.browser.test.ts`, `tests/browser/ailmentGlowFallback.browser.test.ts` | Collex-1vdj.7 | Vitest passed 2026-12-24, working tree on 6a32afdd. Both ran on WebGL 2; WebGPU is checked by eye in local runs. |
