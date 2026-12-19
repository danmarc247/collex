# Verification Traceability (`grittify-brutalist-look`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Rest-state post stack enforces chiaroscuro look without resting blur | tests/browser/renderer.browser.test.ts | Collex-2hx | vitest browser WebGL 2 pass |
| Core scenes boot within draw-call and triangle budgets on WebGL 2 | tests/e2e/boot.spec.ts | Collex-2hx | playwright WebGL 2 boot pass |
| All 21 tilesets map to distinct scanned floor sets within budget | tests/browser/levelView.browser.test.ts | Collex-2hx | vitest browser levelView pass |
| Every tileset maps all 8 prop slots to existing Poly Haven GLBs | tests/unit/level/tilesetProps.test.ts | Collex-2hx | vitest unit pass |
| All 17 enemy archetypes, 6 boss archetypes, and 5 weapon classes resolve cleanly | tests/unit/actors/enemyModels.test.ts, tests/unit/actors/weaponModels.test.ts, tests/unit/actors/bossModels.test.ts, tests/unit/actors/bossArchetypes.test.ts, tests/unit/ecology.test.ts | Collex-2hx | vitest unit pass |
| HUD telemetry labels, icons, and live updates follow clinical monochrome rules | tests/unit/hud/strings.test.ts, tests/unit/hud/itemIcons.test.ts, tests/browser/hud.browser.test.ts, tests/browser/itemIcons.browser.test.ts, tests/browser/kineticUi.browser.test.ts | Collex-2hx | vitest unit + browser pass |
| Owner visual sign-off on grittified 3D & HUD captures (`AGENTS.md` Rule 13) | Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review | Collex-2hx | Pending owner sign-off |
