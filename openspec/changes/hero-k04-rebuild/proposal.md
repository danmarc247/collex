## Why
The owner's reference review scored the hero (Unit K-04) 1 of 5: a chunky cartoon blob carrying a halberd, while ref-01 and ref-48 to ref-54 ask for a lean 7.5-head figure (gloss-white bubble helmet, dark suit, one crimson pauldron, coat-tails, cyan accent) and ref-49 asks for an industrial weapon set with zero medieval shapes.

## What Changes
- The hero is one skinned mesh (one material) on its own lean skeleton, driven every frame by the KayKit rig's clips (render-side retarget: copied joint rotations, leg IK, ground contact solve, left-hand IK onto two-handed fore-grips, verlet coat-tails).
- Player weapon props become the industrial set: Sonic Pole-Cannon, Arc-Baton, Pneumatic Cannon, Rail-Rifle, Rigged Floodlight. Class ids, stats and simulation are unchanged; display names change (hotbar label, three halberd base names).
- Hero locomotion uses its own clip speeds and stride warp; attack follow-through eases out after the impact frame (impact timing unchanged).
- Dodge afterimages clone the hero figure.

## Impact
Render code in `src/game/view/actors/`, display strings in `src/sim/items/types.ts`, `src/sim/items/bases.ts`, `src/game/hud/hotbar.ts`. Look and feel change: needs the owner's sign-off.
