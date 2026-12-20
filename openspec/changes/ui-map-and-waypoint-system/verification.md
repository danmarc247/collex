# Verification: UI Map and Waypoint System

| Scenario | Verification | Task | Evidence |
|---|---|---|---|
| Corner minimap zoom controls adjust visible radar range | Unit + browser test (`tests/unit/hud/minimapGeometry.test.ts`, `tests/browser/minimap.browser.test.ts`) | 1.2, 1.4 | `npx vitest run minimapGeometry` & `npm run test:browser` |
| Live heading cone tracks player facing and camera azimuth | Unit + browser test (`tests/unit/hud/minimapGeometry.test.ts`, `tests/browser/minimap.browser.test.ts`) | 1.2, 1.4 | `npx vitest run minimapGeometry` & `npm run test:browser` |
| CSS custom property skinning overrides minimap palette | Browser test (`tests/browser/minimap.browser.test.ts`) checking computed `--map-*` token bridge | 1.1, 1.4 | `npm run test:browser` |
| Toggle between full panel and transparent overlay modes | Browser test (`tests/browser/minimap.browser.test.ts`) toggling overlay mode and verifying preserved pan/zoom/waypoint | 1.3, 1.4 | `npm run test:browser` |
| Sector header displays zone name and clearance progress | Browser test (`tests/browser/minimap.browser.test.ts`) asserting `place` and `sectorClearance` text in overlay header | 1.3, 1.4 | `npm run test:browser` |
| Interactive legend toggles marker category visibility | Browser test (`tests/browser/minimap.browser.test.ts`) clicking legend buttons and checking `aria-pressed` + filtered draw | 1.3, 1.4 | `npm run test:browser` |
| Clicking a revealed walkable cell places or clears a custom waypoint pin | Browser test (`tests/browser/minimap.browser.test.ts`) clicking revealed floor, same hex, wall, and unrevealed fog | 1.3, 1.4 | `npm run test:browser` |
| Off-radar active waypoint displays rim directional chevron and distance readout | Unit + browser test (`tests/unit/hud/minimapGeometry.test.ts`, `tests/browser/minimap.browser.test.ts`) asserting rim angle and `42 m` readout | 1.1, 1.2, 1.4 | `npx vitest run minimapGeometry` & `npm run test:browser` |
| Custom waypoint pin auto-clears within 3.5 metres | Unit + browser test (`tests/unit/hud/minimapGeometry.test.ts`, `tests/browser/minimap.browser.test.ts`) asserting arrival threshold `<= 3.5 m` | 1.1, 1.2, 1.4 | `npx vitest run minimapGeometry` & `npm run test:browser` |
| Custom pin takes priority over objective beacon without clearing the beacon | Unit test (`tests/unit/hud/minimapGeometry.test.ts`) verifying `resolveActiveWaypoint` priority and fallback | 1.1, 1.4 | `npx vitest run minimapGeometry` |
| Registered marker provider renders on both maps and unregisters cleanly | Unit + browser test (`tests/unit/hud/minimapRegistry.test.ts`, `tests/browser/minimap.browser.test.ts`) | 1.1, 1.4 | `npx vitest run minimapRegistry` & `npm run test:browser` |
| Provider markers obey fog-of-war visibility and error isolation | Unit test (`tests/unit/hud/minimapRegistry.test.ts`) verifying fog gating, throwing provider isolation, and 20 Hz / `< 1.5 ms` budget | 1.1, 1.4, 1.5 | `npx vitest run minimapRegistry` & `npm run verify` |
