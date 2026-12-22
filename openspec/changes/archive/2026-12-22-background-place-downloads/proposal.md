# Proposal: Title first, next place in the background

## Why

Owner, 22 Dec 2026: "improve performance by deferred loading but without pop ins".

- The title screen shows only a small sculpture. Before it appears, the game downloads about 7 MB for the hub, builds it and compiles its shaders. A new character starts in the tutorial and does not need the hub at all.
- Each trip to a Zone downloads 2 to 4 MB while the player waits at the loading screen.
- Two models appear late: the boss model is requested when the boss spawns, and the hub stations replace simple stand-ins after the hub is shown.

## What Changes

- The title screen appears without a level. The level is built behind the loading screen when the player starts.
- While the title or a level is shown, the files of the next likely place download into the browser cache, at low priority. Nothing is parsed, uploaded or shown.
- Boss model and hub stations are loaded and compiled before the loading screen lifts.
- Audio, level view, figures and story modules load side by side.

## Capabilities

### New Capabilities
- `background-loading`: when files load, and what must be ready before the player sees a place.

## Out of scope

- Streaming objects into a running level (`zero-popin-dynamic-asset-streaming`).
- Smaller files and textures.
