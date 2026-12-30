# Design

Source: ai-game.dev, "three.js r188 for Web Games", 21 December 2026, checked against the installed package `three@0.188.0`. The package wins where they differ.

| Feature | In the package | Use here |
|---|---|---|
| Crossfade of detail levels | `LOD.transition`, `lodDither`, `lodTransition` | Figures between full and crowd body, field props, landmarks. Batched bodies have no `LOD` object: the state of the transition is a value per instance, with the same two complementary masks |
| `GPUTimer` | `src/renderers/common/GPUTimer.js` | Debug overlay, `npm run bench`, comparison runs. Result is `null` without the browser feature: show "not available" |
| Tracked resources | `renderer.info.resources` | Memory view in Debug, leak test over a Zone change |
| Dithering | `renderer.dithering`, last step of the render pipeline | On for all tiers, off in golden pictures only if they become unstable |
| Multi-bounce occlusion | `PhysicalLightingModel` | Works only for shade that enters the materials. Today the shade is multiplied onto the finished picture in `look.ts`; it moves into the light calculation |
| Specular ambient light | built in | `metalBounce` and the reduced metal in `PIECE_LOOK.metal` were made because metal turned black. Measure again and remove what is no longer needed |
| Light probe grid | `LightProbeGrid` | One small grid per Zone from the neon and lamp table, baked at load within the time budget |
| Live HTML in a texture | `HTMLTexture` | Experimental in browsers. Terminals in Outposts and the title, always with the present texture as fallback |
| Gaussian splats | `GaussianSplat` with `antialiased` | Our look is drawn, not scanned. So no scans: splats are sampled from our own models as a recording that falls apart. High and ultra only |
| Impostors, meshlets | `Impostor`, `MeshletDrawingPipeline` | Trial against the present batches with `GPUTimer`. Adopt only with a gain of 10 % in the densest scene, else remove and record the numbers |

Rules: every feature works or switches off on the WebGL 2 path. Nothing compiles shaders during play. Draw calls and memory stay in the budgets of GAME.md. In a crossfade both levels are drawn, so bands are narrow for enemies and wide for landmarks. Numbers of `GPUTimer` are not comparable with older numbers: take a new baseline first.
