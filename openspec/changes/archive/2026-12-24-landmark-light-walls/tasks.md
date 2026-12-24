## 1. Data and placement (tests first)

- [x] 1.1 Make seven new murals with a script of our own and record them in `assets-src/SOURCES.md` (rule 7; the old ones had no proven origin and were removed, `Collex-kubw`); owner confirms the hero height constant (1.8 m here, 1.7 m in `GAME.md`)
- [x] 1.2 Failing unit tests `tests/unit/level/lightWalls.test.ts`: size and limits examples, qualifying runs, behind-the-rim footprint, start and corridor rooms excluded, count examples (9, 10, 25), spacing over seeds 1 to 30, hub rule, table complete (21 ids, 15 lit, 4 ink, 2 none)
- [x] 1.3 `src/game/view/level/stations/lightWallTuning.ts`: the table, `HERO_HEIGHT_M` (in `tuning.ts`), kind constants, spill numbers
- [x] 1.4 `src/game/view/level/stations/lightWall.ts`: pure `resolveLightWalls(level, tilesetId)`

## 2. Mesh and light

- [x] 2.1 Failing browser tests in `tests/browser/lightWalls.browser.test.ts`: draw calls at most +2 and at most 110, triangles at most 120, nothing drawn from behind, memory returns after dispose, same on `?forceWebGL=1`
- [x] 2.2 Mesh: one merged single-sided geometry, one node material (mural, kind constants as uniforms, breath, scroll, dropout on `airTime`), ink variant; spill quads through the existing quad batch
- [x] 2.3 `src/game/view/level/index.ts`: create after the landmark anchor, add to the level group, dispose with it; minimal tier skips motion and spill
- [x] 2.4 Unit tests for the light maths: brightness 1.3 and 0.65 examples, dropout slot count, reduced-motion freeze, spill alpha 0.045

## 3. Review

- [x] 3.1 Debug view lists each light wall of the level (room, side, width, kind) next to the landmark line
- [x] 3.2 Fixed-camera before and after captures for corroded_noir, sodium_lightbox, projection_sanctuary, triptych_monolith and white_void, with the lone hero in frame for scale, and a clip of the camera circling one wall
- [x] 3.3 Scale, count and ink variant accepted for now without the owner's look (2026-12-24, standing instruction); the REVIEW jump `light-walls` stays
