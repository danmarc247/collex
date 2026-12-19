## Why

Bead `Collex-yxq` asks for a colour grade for each tileset and "cheap, quick shaders used with taste". The 80-reference review (`Collex-hw7`) scored tilesets 2 of 5 because they differ mostly by rim colour: `corroded_noir` and `sodium_lightbox` read as the same grey night with a different tint on the wall edge. The pictures set one grade per place: ref-05 and ref-12 cold, desaturated, crushed blacks; ref-04 and ref-29 warm amber over deep umber; ref-17 and ref-19 lilac over ink black; ref-20 and ref-28 lifted, nearly colourless whites; ref-33 Prussian blue. Today the post stack in `src/engine/look.ts` has one global look (bloom, vignette `0.28`, no grade), so a tileset can only change colour through its materials.

The owner added: "be careful with too many shaders, this should be a real game, not a shader demo". So this change is a table of numbers (data) applied by one small, uniform-driven step, plus exactly three named effects, each with a stated cost and a hard ceiling. No LUT texture, no new render pass, no noise in the full-screen step.

Not covered elsewhere: `grittify-brutalist-look` tunes the global `LOOK` numbers (bloom, grain, vignette) and `tileset-dark-floors` changes floor surfaces and lights; neither grades per tileset. This change leaves their numbers alone and only adds the per-tileset layer on top.

## What Changes

- A grade table for all 21 tilesets (16 sector zones and 5 hubs): lift, gain, gamma, saturation, split-tone, bleach bypass, vignette strength, bloom tint. Pure data in `src/game/view/level/grades.ts`.
- One `grade` step in the post stack (`src/engine/look.ts`), placed after depth of field and before vignette, written with `three/tsl` nodes driven only by uniforms. Switching tileset changes uniform values, never the node graph, so nothing recompiles.
- A crossfade of 0.9 s (54 fixed steps of 1/60 s) between the grade of the old and the new level, driven by simulation time, not the wall clock.
- A neutral grade for the title scene, the world map and the reference level, so existing golden screenshots keep their pixels.
- Exposure bands per class of tileset in the data, checked by tests, with the open question about the `GAME.md` exposure guard left to the owner.

## Capabilities

### New Capabilities
- `tileset-grading`: grade data per tileset, grade math and order, the three allowed effects and their cost, crossfade, neutral grade, exposure bands.

### Modified Capabilities
None. (`regional-tilesets` in `as-built-baseline` stays true: the grade is a separate table keyed by tileset id, not a new field of the tileset record.)

## Out of scope

- Any new texture, LUT file, asset or package.
- Changing the global `LOOK` numbers, tone mapping (`ACESFilmic`, exposure 1.0) or the tier switches.
- Changing floor, wall or light colours (`tileset-dark-floors`, `grittify-brutalist-look`).
- Colour grading the HUD.

## Impact

- New: `src/game/view/level/grades.ts` (table), `src/engine/grade.ts` (types, CPU reference maths, crossfade), tests.
- Changed: `src/engine/look.ts` (one step, uniforms in `PostControls`), `src/game/view/level/index.ts` (tell the pipeline which grade the level has), debug view TILESETS tab (swatch of the grade).
- No simulation change, no new package, no new asset.
- Look change: needs the owner's sign-off (AGENTS.md rule 13). Open question for the owner: the `GAME.md` exposure guard (mean luminance 90 to 160 of 255) contradicts ref-12 and `tileset-dark-floors`; this change keeps its own bands (see the spec) until the owner decides.
- Source bead: `Collex-yxq`.
