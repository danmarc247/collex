---
name: progressive-loading
description: Use when implementing level loading, a loading screen, streaming of distant content, level-of-detail switching or unloading - anything where objects must not pop in or stall the frame.
---

# Loading without pop-in

## Sequence

1. Tiered manifest. Every asset belongs to a tier with its byte size: `boot` (menu), `critical` (first playable view), `near`, `far`.
2. Load `boot` and `critical` behind a loading screen. Progress is loaded bytes over manifest bytes, not a fake timer.
3. Before reveal: add the objects hidden, then

```ts
await renderer.compileAsync(scene, camera);     // compiles materials up front
renderer.initTexture(texture);                  // upload a texture before first use
```

4. Stream `near` and `far` by distance to the player. Decode off the main thread where the loader supports it. Integrate finished objects into the scene in slices of at most 4 ms per frame.
5. An object becomes visible only when geometry, textures and compiled material are all ready. Then fade it in over 200 to 300 ms (opacity or dithered alpha written in TSL).
6. Level-of-detail switches use hysteresis: switch down at one distance and back up at a shorter one, so objects at the boundary do not flicker.
7. Unload: call `dispose()` on geometries, materials and textures, `geometry.disposeBoundsTree()` where a BVH was built, and remove physics bodies. Keep a running total of loaded bytes against a memory budget.

`compileAsync` was run in testing. `initTexture` exists in r187 but was not executed.

## Rules

- Never add a visible mesh to the scene in the same frame its material first compiles.
- Never block the frame on `fetch` or decode. A frame that integrates new content still has to finish in budget.
- Code is split the same way as assets: systems a scene does not need are not downloaded for it.
- Instanced and batched meshes: reserve capacity up front, then set instances visible as their data arrives.

## Check

In an e2e test, load the scene with network throttling, step the game, and assert that `snapshot()` never reports a visible object whose assets are still pending.
