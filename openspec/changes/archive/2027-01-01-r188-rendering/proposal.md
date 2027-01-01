# Use the new rendering features of three.js r188

## Why
Owner, 30 December 2026: "USE ALL THESE CUTTING EDGE FEATURES", with an article about three.js r188. The game runs on 0.188.0, but uses none of its opt-in features. Three of them answer problems we have today: enemies and props change their detail in one hard step, dark gradients can show bands, and frame times measured on a busy computer were too noisy to judge a change.

## What Changes
- Detail levels of figures and props crossfade with a screen-door pattern, shadows included.
- The graphics card's own time is measured with `GPUTimer` in the Debug overlay and in the benchmarks.
- The Debug console lists the memory each pass and scene holds, and a test finds what a Zone leaves behind.
- The last step of the picture is dithered against banding.
- Contact shade goes through the light calculation of the materials, so bright and metal surfaces keep reflected light. Ambient light now reflects in metal, and the workaround for black metal goes away.
- Baked local light carries the neon of a Zone onto figures and props.
- Screens in Outposts show live interface text where the browser can do it, and the present picture elsewhere.
- One recorded apparition per Outpost story moment is drawn as Gaussian splats made from our own models.
- Impostors and the meshlet pipeline are tried on the densest scene and kept only where they measure faster.

## Impact
Rendering only. No change to the simulation, saves or balance. Capabilities: new `r188-rendering`, `detail-crossfade`.
