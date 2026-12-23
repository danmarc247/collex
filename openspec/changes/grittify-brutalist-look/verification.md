# Verification Traceability (`grittify-brutalist-look`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Rest-state post stack enforces chiaroscuro look without resting blur | tests/browser/renderer.browser.test.ts | Collex-2hx | vitest browser WebGL 2 pass (suite passed 2026-12-22) |
| Core scenes boot within draw-call and triangle budgets on WebGL 2 | `tests/e2e/boot.spec.ts` | Collex-vj0o | Playwright passed 2026-12-23 on 3edd458b. Five WebGL 2 boots with seed 7 at tick 31 met both budgets with no errors. |
| All 21 tilesets map to distinct scanned floor sets within budget | tests/browser/levelView.browser.test.ts | Collex-2hx | vitest browser levelView pass (suite passed 2026-12-22) |
| Every tileset maps all 8 prop slots to existing Poly Haven GLBs | tests/unit/level/tilesetProps.test.ts | Collex-2hx | vitest unit pass (suite passed 2026-12-22) |
| All 17 enemy archetypes, 6 boss archetypes, and 5 weapon classes resolve cleanly | tests/unit/actors/enemyModels.test.ts, tests/unit/actors/weaponModels.test.ts, tests/unit/actors/bossModels.test.ts, tests/unit/actors/bossArchetypes.test.ts, tests/unit/ecology.test.ts | Collex-2hx | vitest unit pass (suite passed 2026-12-22) |
| HUD telemetry labels, icons, and live updates follow clinical monochrome rules | tests/unit/hud/strings.test.ts, tests/unit/hud/itemIcons.test.ts, tests/browser/hud.browser.test.ts, tests/browser/itemIcons.browser.test.ts, tests/browser/kineticUi.browser.test.ts | Collex-2hx | vitest unit + browser pass (suite passed 2026-12-22) |

## Additional checks outside the current scenarios

- Owner visual sign-off on grittified 3D & HUD captures (`AGENTS.md` Rule 13) — Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review — Collex-2hx — Owner approved the visual design on 2026-12-22 (Collex-qy1a). Backend capture checks remain separate.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/hud.browser.test.ts`
- `tests/browser/itemIcons.browser.test.ts`
- `tests/browser/kineticUi.browser.test.ts`
- `tests/browser/levelView.browser.test.ts`
- `tests/browser/renderer.browser.test.ts`
- `tests/unit/actors/bossArchetypes.test.ts`
- `tests/unit/actors/bossModels.test.ts`
- `tests/unit/actors/enemyModels.test.ts`
- `tests/unit/actors/weaponModels.test.ts`
- `tests/unit/ecology.test.ts`
- `tests/unit/hud/itemIcons.test.ts`
- `tests/unit/hud/strings.test.ts`
- `tests/unit/level/tilesetProps.test.ts`

## Fixed-camera comparison on 23 December 2026

Builds `17a23158` (before the visual overhaul) and `baa735af` (later campaign build) used their production bundles, seed 7, mid quality, the hero camera at tick 1 and a 960 × 540 viewport. The panel view uses Escape in Tenement. The game reported the requested scene and renderer on every boot. Both renderers used Chromium with SwiftShader. These captures show the accumulated visual changes and do not measure hardware performance.

| Scene | WebGL 2 before | WebGL 2 after | WebGPU before | WebGPU after |
|---|---|---|---|---|
| Reference | [View](../../../docs/engineering/media/grit/before-webgl2-reference.png) | [View](../../../docs/engineering/media/grit/full-webgl2-reference.png) | [View](../../../docs/engineering/media/grit/before-webgpu-reference.png) | [View](../../../docs/engineering/media/grit/full-webgpu-reference.png) |
| Hub | [View](../../../docs/engineering/media/grit/before-webgl2-hub.png) | [View](../../../docs/engineering/media/grit/full-webgl2-hub.png) | [View](../../../docs/engineering/media/grit/before-webgpu-hub.png) | [View](../../../docs/engineering/media/grit/full-webgpu-hub.png) |
| Tenement | [View](../../../docs/engineering/media/grit/before-webgl2-tenement.png) | [View](../../../docs/engineering/media/grit/full-webgl2-tenement.png) | [View](../../../docs/engineering/media/grit/before-webgpu-tenement.png) | [View](../../../docs/engineering/media/grit/full-webgpu-tenement.png) |
| Foundry | [View](../../../docs/engineering/media/grit/before-webgl2-foundry.png) | [View](../../../docs/engineering/media/grit/full-webgl2-foundry.png) | [View](../../../docs/engineering/media/grit/before-webgpu-foundry.png) | [View](../../../docs/engineering/media/grit/full-webgpu-foundry.png) |
| Stacks | [View](../../../docs/engineering/media/grit/before-webgl2-stacks.png) | [View](../../../docs/engineering/media/grit/full-webgl2-stacks.png) | [View](../../../docs/engineering/media/grit/before-webgpu-stacks.png) | [View](../../../docs/engineering/media/grit/full-webgpu-stacks.png) |
| Pause panel | [View](../../../docs/engineering/media/grit/before-webgl2-tenement-menu.png) | [View](../../../docs/engineering/media/grit/full-webgl2-tenement-menu.png) | [View](../../../docs/engineering/media/grit/before-webgpu-tenement-menu.png) | [View](../../../docs/engineering/media/grit/full-webgpu-tenement-menu.png) |
