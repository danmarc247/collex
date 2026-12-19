## Why

Item 9 of the review list in bead `Collex-hw7`: "cloud and light-shaft chasm in the void" (medium effort; skybox scored 1 of 5). The references are ref-02 (ice-cyan and crimson ink clouds), ref-03 (cobalt storm bank with one piercing vertical searchlight), ref-04 (sodium amber over verdigris, behind black mullions), ref-39 (a sea of gunmetal micro-towers below), ref-20, ref-25, ref-27 and ref-29 for the other chasm modes. `style-refs/NOTES.md` asks for "domain-warped TSL cloud shaders + vertical light shafts + optional architectural mullion framing in the undercity void".

The owner requirement that must not break is ref-77: "100 % solid opaque, richly textured ground plane framed by sculpted wall rims that drop cleanly into pure matte black void (`#000000`) in all unwalkable areas ... zero translucent floors or distracting undercity beneath". `tileset-dark-floors` and `grittify-brutalist-look` enforce it with `scene.background = 0x000000` and a void-coloured wall top.

What exists: `src/game/view/level/atmosphere/undercity.ts` already builds 72 hex piers and a domain-warped cloud plane at y = -9.5 for the 8 chasm modes, but nothing calls `createUndercity` (it was switched off to keep the void black), so the chasm does not show at all. It also puts piers within 2 cells of the playfield, which would break ref-77 if it were turned on as it is.

So the work is a rule, not a shader: say exactly where black must remain and where the chasm may show, then turn on a cheaper version of what exists, only where it may show.

Related and not duplicated: `tileset-dark-floors` (floors, the black void colour), `landmark-light-walls` (lit walls behind the rim; they stand 1.0 m outside the rim and are inside the black ring by design, as a landmark), `tileset-grading` (frame colour grade). No change specifies the chasm.

## What Changes

- A black ring: everything within 16 m (horizontal) of any floor or wall cell shows no chasm at all, only the tileset's void colour (`#000000`, or the high-key background in the 4 white tilesets). The ring is derived from the camera's lowest play pitch and the depth of the cloud plane, not guessed.
- The chasm (clouds, light shafts, far piers) shows only beyond that ring, fading in between 16 m and 26 m, and only below the floor (cloud plane at y = -9.5, piers topped at y = -1.8 or lower).
- A small distance mask (an R8 texture, one texel per 2 m) computed once per level from the level cells.
- The chasm table for all 21 tilesets: mode, two colours, strength, number of light shafts.
- A cheaper cloud shader (2 noise reads, not 4), a new tier switch (`minimal` off, `low` clouds only, `mid` clouds and shafts, `high` and `ultra` everything), at most 3 added draw calls and about 1200 triangles.

## Capabilities

### New Capabilities
- `void-chasm-sky`: where black stays, where the chasm shows, the mask, the per-tileset table, tiers and cost.

### Modified Capabilities
None.

## Out of scope

- Reflections of the chasm sky in wet floors (ref-04 translation), mullion frames beyond the existing `sodium_mullion` grid, bokeh orbs of `amber_bokeh` and `synaptic_bokeh` as separate objects (the colours and strength are kept, the orbs are a later idea).
- Anything inside the black ring, the floor, the walls, the rim colour.
- The debug camera `low` (16 degrees), which is outside the play pitch range and may see the ring edge.

## Impact

- Changed: `src/game/view/level/atmosphere/undercity.ts` (mask, 2-noise clouds, shafts, piers outside the ring), `src/game/view/level/index.ts` (create and dispose it), `src/engine/quality.ts` (one switch `chasm`), `src/game/view/level/tuning.ts` (the numbers).
- New: `src/game/view/level/atmosphere/voidMask.ts` (pure distance function and the texture), tests.
- No simulation change, no new package, no new asset.
- Look change: needs the owner's sign-off (rule 13). Open question for the owner: the ring is 16 m because the cloud plane is 9.5 m deep and the camera may pitch down to 36 degrees (parallax 13.1 m); a shallower plane at -4 m would allow a 9 m ring and show the chasm closer, at the price of a less deep look.
- Source bead: `Collex-hw7`, item 9.
