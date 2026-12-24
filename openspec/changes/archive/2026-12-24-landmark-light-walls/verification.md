# Verification for landmark-light-walls

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Worked example, sector | `tests/unit/level/lightWalls.test.ts`: "worked example: a run of 14 m carries a wall 12 m wide and 9 m tall" | Collex-cfa.1.2 | Vitest passed 2026-12-24 |
| Limits | `tests/unit/level/lightWalls.test.ts`: "limits: 8 to 18 m in a sector, 8 to 22 m in a hub" | Collex-cfa.1.2 | Vitest passed 2026-12-24 |
| Taller than the rim | `tests/unit/level/lightWalls.test.ts`: "taller than the rim of every tileset that has a wall" | Collex-cfa.1.2 | Vitest passed 2026-12-24 |
| Same level, same walls | `tests/unit/level/lightWalls.test.ts`: "same level, same walls; another tileset changes only the kind" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Behind the rim, not in the room | `tests/unit/level/lightWalls.test.ts`: "behind the rim: no floor within 1 m of any part, and it faces the room" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Short walls do not qualify | `tests/unit/level/lightWalls.test.ts`: "nine cells down (8.4 m) are too short… and: a side with an opening, or with floor within 3 m behind it, carries none" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Start room clear | `tests/unit/level/lightWalls.test.ts`: "no light wall stands in a start room or a corridor" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Count examples | `tests/unit/level/lightWalls.test.ts`: "9, 10 and 25 qualifying rooms give 1, 2 and 3 walls" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Spacing | `tests/unit/level/lightWalls.test.ts`: "seeds 1 to 30: at least 40 m apart, and 30 m from the start outside the destination" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Destination first | `tests/unit/level/lightWalls.test.ts`: "destination first: exit, then boss, then anchor" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Hub | `tests/unit/level/lightWalls.test.ts`: "each hub has one wall, 11.7 m tall, in its largest room with a long wall" | Collex-cfa.1.4 | Vitest passed 2026-12-24 |
| Seven murals | `tests/unit/level/lightWalls.test.ts` and `tests/unit/content/assetSources.test.ts`: "the table has all 21 tilesets… and: every file under public/assets has a line" | Collex-cfa.1.1 | Vitest passed 2026-12-24 |
| Table is complete | `tests/unit/level/lightWalls.test.ts`: "the table has all 21 tilesets: 15 lit, 4 ink, 2 without" | Collex-cfa.1.3 | Vitest passed 2026-12-24 |
| High-key tilesets get ink | `tests/unit/level/lightWalls.test.ts`: "white tilesets carry ink, which emits nothing" | Collex-cfa.1.3 | Vitest passed 2026-12-24 |
| Kind changes only constants | `tests/browser/lightWalls.browser.test.ts`: "a scan wall and a falling wall share one shader program" | Collex-cfa.2.2 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Brightness feeds bloom | `tests/unit/level/lightWalls.test.ts`: "a white mural pixel gives the brightness of the table, a grey one half of it" | Collex-cfa.2.4 | Vitest passed 2026-12-24 |
| Dropout rate | `tests/unit/level/lightWalls.test.ts`: "5 to 14 of 600 slots drop out, the same on every run, never for a steady wall" | Collex-cfa.2.4 | Vitest passed 2026-12-24 |
| Reduced flashing | `tests/unit/level/lightWalls.test.ts`: "reduced motion and reduced flashing never drop out" | Collex-cfa.2.4 | Vitest passed 2026-12-24 |
| Reduced motion | `tests/browser/lightWalls.browser.test.ts`: "the picture falls; with reduced motion and on the minimal tier it stands still" | Collex-cfa.2.3 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Spill size | `tests/unit/level/lightWalls.test.ts`: "the spill of a 12 m wall is 14 m wide and fades to nothing at 6 m" | Collex-cfa.2.4 | Vitest passed 2026-12-24 |
| Draw calls and triangles | `tests/browser/lightWalls.browser.test.ts`: "two draw calls and few triangles for all walls; seen in front, invisible from behind" | Collex-cfa.2.1 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Both renderers | `tests/browser/lightWalls.browser.test.ts`: "whole file on WebGL 2 and, with `VITE_GRADE_WEBGPU=1`, on WebGPU" | Collex-cfa.2.1 | Chromium passed 2026-12-24 — 6 of 6 on WebGL 2 and 6 of 6 on WebGPU, where a fallback would show |
| Invisible from behind | `tests/browser/lightWalls.browser.test.ts`: "two draw calls and few triangles for all walls; seen in front, invisible from behind" | Collex-cfa.2.1 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Player behind the wall | `tests/browser/lightWalls.browser.test.ts`: "two draw calls and few triangles for all walls; seen in front, invisible from behind" | Collex-cfa.2.2 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| List of the level | `tests/browser/lightWalls.browser.test.ts`: "the Debug view lists every light wall of the level" | Collex-cfa.3.1 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Memory returns | `tests/browser/lightWalls.browser.test.ts`: "textures and geometries return when the level goes" | Collex-cfa.2.1 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |
| Level hash unchanged | `tests/unit/level/lightWalls.test.ts`: "placing light walls leaves the level untouched" | Collex-cfa.2.3 | Vitest passed 2026-12-24 |
| Black stays around the terrain | `tests/browser/lightWalls.browser.test.ts`: "rims and gap stay black in front of the lit wall" | Collex-cfa.2.1 | Chromium passed 2026-12-24 on WebGL 2 (04:34) and WebGPU (03:53) |

Pictures: `review/2026-12-24-light-walls/` (before and after, near and far, five places; one clip around the wall of corroded_noir). "Before" is the same scene with the light walls hidden. White Void has its first wall on a side the resting camera sees from behind, so its near picture is turned.

Open: the owner's look at scale, count and ink (3.3).
