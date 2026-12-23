# Verification Traceability (`tileset-dark-floors`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Complete mapping across 21 tilesets | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass (suite passed 2026-12-22) |
| Mean-normalized tinting | tests/unit/level/tilesetProps.test.ts, tests/browser/levelView.browser.test.ts | Collex-5df | vitest unit + browser pass (suite passed 2026-12-22) |
| Retain and release lifecycle | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass (suite passed 2026-12-22) |
| Dark vs high-key biome contrast | tests/browser/levelView.browser.test.ts, tests/browser/renderer.browser.test.ts | Collex-5df | vitest browser pass (suite passed 2026-12-22) |
| Solid opaque floor material properties | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass (suite passed 2026-12-22) |
| Reference level draw-call budget | tests/browser/levelView.browser.test.ts | Collex-5df | vitest browser pass (suite passed 2026-12-22) |

## Additional checks outside the current scenarios

- Owner sign-off on chiaroscuro darkness vs GAME.md exposure guard — Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review — Collex-5df — Owner approved the visual design on 2026-12-22 (Collex-qy1a). Backend capture checks remain separate.

Owner review 22 on 23 December 2026 — Change approved once applied. Keep the dark image and adjust the reference exposure guard around mean 44.

Decision 22 applied. The reference passed at mean 44.47 with 14.04% crushed and 0.0015% clipped. Lighting is unchanged.
