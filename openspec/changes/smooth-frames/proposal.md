## Why

The owner: "Animations seem to be very jerky and not 60fps high quality supersmooth" (beads Collex-awq, Collex-bdf, Collex-acg). An audit found the scene pass always rendered 4x MSAA (the renderer's `antialias: true` reaches `pass()` through `renderer.samples`) at up to 1.75x the device pixel ratio on every tier, even a full-screen 5K canvas; the tier was always ultra; nothing reacted to slow frames; and a skinned figure (mesh, skeleton, mixer) existed for every enemy in the level, 245 to 600, with hidden ones still walked by every matrix update.

## What Changes

- **MSAA per tier.** A `msaaSamples` field in `Quality`: high and ultra 4x MSAA, low and mid FXAA (now correctly after tone mapping), minimal neither. The renderer has no MSAA of its own; the scene pass takes its samples from the tier.
- **Pixel ratio per tier.** `pixelRatioCap` (1, 1.25, 1.5, 1.75, 1.75) and `maxPixels` (a device-pixel budget: 1.0 M to 4.1 M) cap the base pixel ratio before the resolution scale. Set in one place, `game.ts`.
- **Tier at boot.** With the setting auto the device decides: ultra, lowered by the WebGL 2 fallback (mid), device memory and core count. A tier in the URL wins, also in test mode; a test run otherwise keeps its golden frame (`TEST_QUALITY`: low content, 4x MSAA, 1.75 cap), so screenshots and counts do not change.
- **Adaptive resolution** in the real-time loop only (`src/engine/adaptiveResolution.ts`, pure): smoothed frame time over the larger of the tier's budget and the display refresh for 1 s steps the scale down by 0.9 to a floor of 0.6; 4 s on budget steps it up by 0.05; a quick re-drop doubles the wait (to 32 s). Shown in the stats overlay.
- **Actors near the focus only.** Enemy and corpse figures are built within 30 m of the focus and released to the rig pool beyond 36 m; a hidden figure between the two is out of the scene graph.
- `bench()` reports exact counts: scene objects, skinned meshes, geometries, textures, drawing-buffer size, pixel ratio, scene-pass samples.

## Capabilities

### Modified Capabilities
- `quality-tiers`: "Five device tiers" gains the anti-aliasing and pixel columns; "Tier choice" gains auto detection, the test frame and the pixel caps.

### New Capabilities
None. Adaptive resolution and actor range are added to `quality-tiers`.

## Look

Low and mid now show FXAA edges instead of 4x MSAA, and big screens render fewer pixels. This is a look change: it needs the owner's sign-off with the reference gallery (`node scripts/gallery.mjs mid`).

## Out of scope

- GPU timestamp queries as the governor's input (the frame interval is used).
- A two-second boot bench (the skill's suggestion); adapter limits beyond the backend.
