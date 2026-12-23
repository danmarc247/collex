## 1. Feed
- [x] 1.1 `MinimapFeed` type and optional `minimap` field in the HUD store; `station` kind on minimap dots
- [x] 1.2 `hudSync.ts` copies rooms, standing crates, seen elites and boss, awake pack centres (read-only)

## 2. Minimap module (`src/game/hud/minimap/`)
- [x] 2.1 `geometry.ts`: radar projection, rim angle, ping fade, zoom steps, overlay view transform, hex snap
- [x] 2.2 `data.ts`: trail sampler, visited rooms, pack pings, threat memory, pack centres
- [x] 2.3 `icons.ts`: 10 distinct icon shapes plus decay text marks
- [x] 2.4 `staticLayer.ts`: classic fog of war (memory canvas dim, view canvas bright, feather), painted incrementally
- [x] 2.5 `fov.ts`: hex line of sight (stand-in for rot.js `hexFov`)
- [x] 2.6 `radar.ts`: thin ring, ticks, rotating cardinals, trail, icons, pings, rim pointers, 20 Hz throttle
- [x] 2.7 `overlay.ts`: panel, fitted size, 4 zoom steps, drag and keyboard pan, legend, waypoint, cached map layer
- [x] 2.8 `minimap.css` and the entry `minimap.ts`; old minimap rules removed from `hud.css`
- [x] 2.9 Redraw cost counters (`stats()`), exposed as `window.__minimapCost` in test mode
- [x] 2.10 Follow-up: replace `minimap/fov.ts` with `hexFov` from `src/sim/level/rotAdapter.ts` once it exists

## 3. Tests (one per scenario)
- [x] 3.1 Unit `tests/unit/hud/minimapGeometry.test.ts`: bearing, rim pointer, fade, too far or inside, zoom steps, wheel zoom anchor, small window size, snap to hex, trail sampling, pack centre, seen elite stays listed, a wall hides what is behind it
- [x] 3.2 Browser `tests/browser/minimap.browser.test.ts`: shapes differ, NPC and station, entering a room, new level clears visits, wall hides, enemy in remembered cell, re-entering, never seen pack, recompute per hex, soft edge, drag vs click, zoom steps, corner keeps position and legend, unrevealed hex, snap and reached, waypoint writes nothing, reduced motion, text size, throttle, static layer untouched

## 4. Review
- [x] 4.1 Capture radar and overlay before and after at 1280x720 and 640x360 (pre-fog build); compare with ref-10, ref-11, ref-30, ref-78
- [x] 4.1b Capture the fog-of-war build and 4K (Chromium, 2026-12-23, `review/scales/fog-3840.png` with visible, remembered and unseen cells)
- [x] 4.2 Run typecheck, biome, unit, browser and `openspec validate --all`
- [x] 4.3 Owner signs off the look (owner approved current visuals 2026-12-22, Collex-qy1a)
