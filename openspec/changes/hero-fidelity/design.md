# Design

Skills: `threejs-webgpu-tsl`, `assets-pipeline`, `performance-budgets`, `look-and-lighting`. Changes `src/game/view/actors/hero*`, `src/game/hud/character/rigViewport/`; nothing in `src/sim`.

- **One source.** Each part is a smooth function of two numbers. Any triangle count comes from it, and the maps are read from the functions, not shot from a dense mesh, so there are no projection faults. Occlusion alone is rendered (Cycles, processor).
- **Files.** `k04.glb` and `k04_portrait.glb`, each with three WebP maps: colour; light, roughness, metal; normal with the cyan light in blue. `heroPose.json` holds joints and the standing pose. Both figures are stored in the drawing pose; the character screen moves the corners once on the processor, body and equipment by the same rule, so equipment cannot drift from the body.
- **How fine.** The frame shows K-04 about 210 pixels tall, 420 at a pixel ratio of 2. There 30,000, 60,000 and 120,000 triangles cannot be told apart, nor maps of 1024 and 2048 (a difference of 0.4 to 0.6 %), so the smallest ships.
- **Two materials.** Body with maps, equipment as before. That is the limit of GAME.md. Both carry the same ailment and hit inputs.
- **Tiers.** `high` and `ultra` load the portrait on the first opening. Below, the character screen uses the figure of play, which is in memory already.
- **No hitch.** Pictures are decoded off the main thread and shaders compiled ahead of the first picture. Until then the frame stays dark.
- **Clothes.** Nothing that reads as armour of the Middle Ages: no chest muscles, shoulder domes, thigh or shin plates, metal belts or torn hems.
