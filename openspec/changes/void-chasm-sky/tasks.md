## 1. Rule and mask (tests first)

- [ ] 1.1 Failing unit tests `tests/unit/view/voidMask.test.ts`: distance rule (0, 10, 16, 16.01), fade values (0.104, 0.5, 0.896), ring recomputed from `CAMERA.pitchMin` and `CHASM_DEPTH`, conservative texels, 110 by 109 size, repeat build equal
- [ ] 1.2 `src/game/view/level/atmosphere/voidMask.ts`: pure `voidDistance(level, x, z)`, `chasmMask(d)`, the R8 texture builder and its dispose; constants `D_BLACK` 16, `D_FULL` 26, `CHASM_DEPTH` 9.5 in `tuning.ts`
- [ ] 1.3 Table test: 21 tilesets against the mode and shaft tables of the spec; colours equal the constants of `undercity.ts` to 8 bit

## 2. Chasm

- [ ] 2.1 Failing browser tests in `tests/browser/levelView.browser.test.ts`: the 576-pixel black test at pitch 36 degrees (dark and white tileset), floor opaque and chasm meshes at or below -1.8 m, draw calls and triangles per tier, at most 2 noise nodes, both renderers
- [ ] 2.2 `undercity.ts`: cloud material with the mask, the sine-pair warp and 2 noise reads, branch on the mask; keep the 8 colour modes and the mullion grid
- [ ] 2.3 `undercity.ts`: piers only where `voidDistance` allows, 48 at most; shafts as one instanced mesh of crossed quads on `airTime`
- [ ] 2.4 `src/engine/quality.ts`: switch `chasm` (off, haze, shafts, full, full) and its table row; `src/game/view/level/index.ts` creates and disposes the part

## 3. Review

- [ ] 3.1 Fixed-camera before and after captures at pitch 36, 50 and 78 degrees for corroded_noir, sodium_lightbox, projection_sanctuary, astrolabe_abyss and white_void, with the ring edge visible in one, and the black-pixel test numbers
- [ ] 3.2 Owner decides the ring (16 m with the deep plane, or 9 m with a plane at -4 m) and signs off the chasm look
