# Verification Traceability (`tileset-dark-floors`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Complete mapping across 21 tilesets | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass |
| Mean-normalized tinting | tests/unit/level/tilesetProps.test.ts, tests/browser/levelView.browser.test.ts | Collex-5df | vitest unit + browser pass |
| Retain and release lifecycle | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass |
| Dark vs high-key biome contrast | tests/browser/levelView.browser.test.ts, tests/browser/renderer.browser.test.ts | Collex-5df | vitest browser pass |
| Solid opaque floor material properties | tests/unit/level/tilesetProps.test.ts | Collex-5df | vitest unit pass |
| Reference level draw-call budget | tests/browser/levelView.browser.test.ts | Collex-5df | vitest browser pass |
| Owner sign-off on chiaroscuro darkness vs GAME.md exposure guard | Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review | Collex-5df | Pending owner sign-off |
