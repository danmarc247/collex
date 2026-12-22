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
| Shapes differ | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Shapes differ: the 10 icon masks are pairwise different |
| NPC and station | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — NPC and station: the merchant is an NPC, the vending machine a station |
| Entering a room | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Entering a room: start room then room 4 makes 2 visited of 4 non-corridor rooms |
| New level clears visits | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
| Bearing | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.9 | Vitest passed 2026-12-22 |
| Fade | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.10 | Vitest passed 2026-12-22 |
| Never seen pack stays hidden | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Never seen pack stays hidden; a pack seen awake keeps its ping |
| Too far or inside | `tests/unit/hud/minimapGeometry.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
| Zoom steps | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.11 | Vitest passed 2026-12-22 |
| Wheel zoom keeps the point under the cursor | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.12 | Vitest passed 2026-12-22 |
| Drag pans, small move clicks | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.13 | vitest 16/16 pass (suite passed 2026-12-22) |
| Small window | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.14 | Vitest passed 2026-12-22 |
| Snap to hex | `tests/unit/hud/minimapGeometry.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Snap to hex: waypoint at the centre of worldToHex(30.2, 20.1) |
| Rim pointer | `tests/unit/hud/minimapGeometry.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Rim pointer: waypoint due south at azimuth 0 is at rim angle pi/2 |
| Reached | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Snap, reached, and same hex clears |
| Unrevealed hex | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Unrevealed hex: no waypoint |
| Trail sampling | `tests/unit/hud/minimapGeometry.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Trail sampling: 20 m straight gives 16 points 0.75 m apart, newest at the player |
| Reduced motion | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Reduced motion: two frames 250 ms apart are pixel-identical |
| Text size | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Text size: readout is 1.5 times larger at text size 1.5 |
| Throttle | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 at 80c6db36 — Throttle: 60 updates in one second redraw the radar at most 20 times |
| Static layer untouched while standing | `tests/browser/minimap.browser.test.ts` | Collex-1sb | Vitest passed 2026-12-22 |
