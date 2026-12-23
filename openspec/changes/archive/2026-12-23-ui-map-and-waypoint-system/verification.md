# Verification Evidence: UI Map and Waypoint System (`Collex-tdh2`)

Date: `2026-12-20`
Status: **passed 2026-12-20** (implementation & unit/architecture/lint/typecheck verification for `Collex-tdh2.*`)

## Deliverables Verified
- `src/game/hud/minimap/registry.ts`: `registerMapMarkerProvider` returning idempotent unsubscribe handle, duplicate ID replacement, fault-isolated `collectProviderMarkers`, fog-of-war gating (`visible | revealed | always`), and legend category filtering.
- `src/game/hud/minimap/tokens.ts`: `--map-*` CSS custom property reader (`readMapTokens`) and cached token bridge (`createMapTokenCache`) with dark-noir defaults.
- `src/game/hud/minimap/geometry.ts` & `src/game/hud/minimap/data.ts`: `RADAR_ZOOM_STEPS = [2.2, 3.4, 5.0]`, `CUSTOM_WAYPOINT_ARRIVE_RADIUS = 3.5`, `HEADING_CONE_HALF_ANGLE = 0.45`, `resolveActiveWaypoint`, `formatDistanceMetres`, and `WaypointSource`.
- `src/game/hud/minimap/radar.ts`, `src/game/hud/minimap/icons.ts`, `src/game/hud/minimap.ts`, `src/game/hud/minimap/minimap.css`: Corner minimap `[+]`/`[-]` zoom controls, skinnable `--map-*` frame, translucent + hairline live heading cone, unified active waypoint rim chevron + live distance readout (`42 m`), `3.5 m` custom pin auto-clear, and provider marker rendering.
- `src/game/hud/minimap/overlay.ts`: Dual-mode Large Tactical Map (`panel` vs Diablo-style `transparent` overlay preserving pan/zoom/waypoint), Sector & Zone + Clearance progress header, interactive filterable Legend with dynamic provider categories, clickable custom waypoint placement/clearing, and provider marker rendering.
- `tests/unit/hud/mapWaypointSystem.test.ts`: Unit coverage across zoom steps, heading cone, token caching/overrides, waypoint priority, `3.5 m` arrival auto-clear, `42 m` off-radar readout, dual overlay modes, clearance header, interactive legend filters, and provider registration/disposal/fog gating/error isolation.

## Verification Commands
- `npm run typecheck`: passed 2026-12-20 (`0` errors)
- `npm run architecture:check`: passed 2026-12-20 (`0` dependency violations)
- `npx biome check --write src/game/hud/minimap/ src/game/hud/minimap.ts tests/unit/hud/mapWaypointSystem.test.ts`: passed 2026-12-20 (`0` errors, `0` warnings)
- `npx vitest run tests/unit/hud/mapWaypointSystem.test.ts tests/unit/hud/minimap*`: passed 2026-12-20 (`29/29` tests across 3 suites)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Corner minimap zoom controls adjust visible radar range | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — discrete corner radar zoom steps [2.2, 3.4, 5.0] clamp cleanly and update radarRangeMetres · corner minimap zoom controls, off-radar 42 m readout, and 3.5 m custom waypoint auto-clear |
| Live heading cone tracks player facing and camera azimuth | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — radar draws live heading cone with 0.45 rad half-angle and --map-cone-* tokens |
| CSS custom property skinning overrides minimap palette | `tests/browser/minimap.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 1ba5266d — Three root CSS overrides reached the DOM and Canvas palette with no style reads on successive radar redraws. |
| Toggle between full panel and transparent overlay modes | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — toggles panel <-> transparent mode preserving pan/zoom/waypoint, displays clearance header, and filters legend |
| Sector header displays zone name and clearance progress | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — toggles panel <-> transparent mode preserving pan/zoom/waypoint, displays clearance header, and filters legend |
| Interactive legend toggles marker category visibility | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — toggles panel <-> transparent mode preserving pan/zoom/waypoint, displays clearance header, and filters legend |
| Clicking a revealed walkable cell places or clears a custom waypoint pin | `tests/browser/minimap.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 1ba5266d — Verified snapping, same-cell removal, Delete, Backspace, CLR WPT and rejection of walls and unseen cells. |
| Off-radar active waypoint displays rim directional chevron and distance readout | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — corner minimap zoom controls, off-radar 42 m readout, and 3.5 m custom waypoint auto-clear |
| Custom waypoint pin auto-clears within 3.5 metres | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — corner minimap zoom controls, off-radar 42 m readout, and 3.5 m custom waypoint auto-clear |
| Custom pin takes priority over objective beacon without clearing the beacon | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — resolveActiveWaypoint prioritizes custom pin over rimPointer provider and exit beacon, with fallback · corner minimap zoom controls, off-radar 42 m readout, and 3.5 m custom waypoint auto-clear |
| Registered marker provider renders on both maps and unregisters cleanly | `tests/browser/minimap.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 1ba5266d — Chromium found the unique marker colour on both canvases and the legend label, then confirmed all three disappeared on disposal. |
| Provider markers obey fog-of-war visibility and error isolation | `tests/unit/hud/mapWaypointSystem.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — enforces fog visibility modes (visible &#124; revealed &#124; always), legend filters, and error isolation |

## Integrated review on 23 December 2026

At `614720f0` the integrated run passed 5,096 unit, 907 Chromium and
104 Playwright tests, including radar zoom, map mode switching and travel.
The preview stage resumed on the same build. See the [corner radar](../../../../docs/engineering/media/decisions/ui_improved_tactical_hud.png)
and [live tactical map](../../../../docs/engineering/media/decisions/ui_improved_large_map_waypoints.png).

At `67cf9784` with the added mode regression, all 44 focused HUD unit tests
and 25 minimap Chromium tests passed. Both [transparent](../../../../docs/engineering/media/decisions/map-transparent.png)
and [panel](../../../../docs/engineering/media/decisions/map-panel.png)
captures use the same test state. The pin stayed at hex 11,6 through both toggles.
