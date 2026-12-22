## Decisions

**Parameters, not a LUT.** `GAME.md` lists a "colour grading LUT (optional)". A 3D LUT needs a texture per tileset (21 files, a texture read per pixel and an authoring tool). Eight numbers per tileset do the same job for this look, can be diffed in a pull request, and tests can read them. Rejected: LUT textures, one per tileset.

**Where in the stack.** Before the output transform, in scene-linear light, after bloom and depth of field. Grading after tone mapping would clip the highlights the bloom threshold (0.96) already chose; grading before bloom would change what blooms. Rejected: after tone mapping, before bloom.

**Same graph for every tileset.** All 21 tilesets use one node graph; only uniform values differ. A graph that changed per tileset would recompile on level change and hitch past the 33 ms budget. The identity grade (lift 0, gain 1, gamma 1, saturation 1, split 0, bleach 0) is the same graph with neutral numbers, not a bypass.

**Exactly three effects, no more.** Split-tone, bleach bypass, bloom tint. Each is a few multiply-adds on a vec3 already in registers. A later change that wants a fourth must show its cost against the ceiling in the spec and change the number "three" on purpose. Moire, scanline overlays, waves and noise are excluded from this step: ref-09 and ref-36 are served by materials in the level, where they cost only where they are seen.

**CPU reference.** `src/engine/grade.ts` holds the same maths in plain TypeScript. Unit tests check the table and the worked example against it; one browser test reads back three patches from the real post stack and compares with the reference, so the TSL graph cannot drift from the numbers.

**Cyanotype Vault black level.** The original blue lift of 0.014 produced 0.0154801 after split toning, above the 0.015 ceiling. A lift of 0.013 produces 0.0147351 and keeps the seven operations unchanged.
