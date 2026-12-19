## Decision: where the pixels come from

The HUD is HTML over one canvas. A 3D hero inside an HTML dialog has three ways in.

- **A second renderer on a second canvas.** Violates "no second renderer"; doubles GPU memory and pipeline compilation.
- **Render to a texture, read back, copy to a 2D canvas.** `readRenderTargetPixelsAsync` per frame stalls the GPU queue; it also needs the readback in WebGL 2 fallback.
- **A second viewport on the same renderer (chosen).** The dialog has a transparent window element; each frame while the tab is open the engine sets `renderer.setViewport` and `setScissor` to the element's rectangle (device pixels) and draws the avatar scene with its own camera after the main pipeline, before the HTML is composited. Cost: one extra pass of at most 40 draw calls. Risk: the post pipeline in `look.ts` owns the final output, so the pass must go after `pipeline.render()` onto the canvas without post effects. Task 1.1 is a spike that proves this on `?forceWebGL=1` and WebGPU; if it cannot be done cleanly the change stops and the owner decides.

## Decision: gear on the 3D hero

The hero is one skinned mesh in one material. Adding six modelled gear pieces needs assets and rig work far beyond this change. The weapon already has a model per class (`WeaponLibrary`). Armour slots show as tier-coloured trim on named vertex groups (a per-slot colour uniform), which the 2D cards already pair with the same tier shapes, so tier is not colour alone.

## Decision: fallback

On the `minimal` quality tier, when the spike's path is unavailable, or when the view throws on creation, the CHARACTER tab shows the 2D avatar only. Nothing breaks.
