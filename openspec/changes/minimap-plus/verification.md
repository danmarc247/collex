# Verification: `minimap-plus`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A wall hides what is behind it | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.1 | Vitest passed 2026-12-22 |
| Enemy in a remembered cell is not drawn | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.2 | vitest 16/16 pass (suite passed 2026-12-22) |
| Re-entering restores full brightness | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.3 | vitest 16/16 pass (suite passed 2026-12-22) |
| Soft edge | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.4 | vitest 16/16 pass (suite passed 2026-12-22) |
| Recompute per hex | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.5 | vitest 16/16 pass (suite passed 2026-12-22) |
| Seen elite stays listed | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.6 | vitest 16/16 pass (suite passed 2026-12-22) |
| Pack centre | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.7 | Vitest passed 2026-12-22 |
| Waypoint writes nothing | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.8 | vitest 16/16 pass (suite passed 2026-12-22) |
| Shapes differ | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| NPC and station | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Entering a room | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| New level clears visits | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
| Bearing | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.9 | Vitest passed 2026-12-22 |
| Fade | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.10 | Vitest passed 2026-12-22 |
| Never seen pack stays hidden | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Too far or inside | `tests/unit/hud/minimapGeometry.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
| Zoom steps | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.11 | Vitest passed 2026-12-22 |
| Wheel zoom keeps the point under the cursor | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.12 | Vitest passed 2026-12-22 |
| Drag pans, small move clicks | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.13 | vitest 16/16 pass (suite passed 2026-12-22) |
| Small window | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.14 | Vitest passed 2026-12-22 |
| Snap to hex | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Rim pointer | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Reached | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Unrevealed hex | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Trail sampling | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Reduced motion | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Text size | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Throttle | Planned check in `tests/browser/minimap.browser.test.ts` | Collex-1sb | Pending |
| Static layer untouched while standing | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
