## Why

Bead `Collex-vfo` asked for "the most impressive stats and inventory / avatar screen" with a posable avatar. `character-screen` built the screen and a 2D avatar: an abstract SVG figure of named bones, forward kinematics and the poses idle, aim, strike and guard (`src/game/hud/character/avatar.ts`, `skeleton.ts`). What the bead still lacks is the hero himself: K-04 as the game draws him (`src/game/view/actors/heroMesh.ts`, one skinned mesh on his own rig) with the gear that is equipped, turned by the player. mannequin.js was ruled out (GPL-3.0, own `WebGLRenderer`), so this view must use the game's own renderer and no extra library.

This change specifies only the remainder: a 3D view inside the CHARACTER tab. The 2D avatar, the slot cards, the pose mapping (`SLOT_POSE`) and the radar stay as built.

## What Changes

- A 3D view of the hero in the CHARACTER tab, drawn by the engine's one `WebGPURenderer` into the rectangle of a placeholder element in the dialog (a second viewport and camera on the same renderer; no second renderer, no new package).
- The hero stands in the idle pose, with the equipped weapon model in hand. Armour slots do not get new modelled pieces; each equipped slot lights its trim zone in the item's tier colour, and an empty slot keeps the neutral trim.
- Drag to rotate (and arrow keys), double click or Home to reset. Hovering or focusing a slot card eases to that slot's pose, as the 2D avatar does.
- A gear change shows within one rendered frame.
- Under reduced motion: no idle sway and no automatic turntable; poses switch at once; drag still rotates because the player drives it.
- Budgets for draw calls, triangles, resolution and time, and a fallback to the 2D avatar where the view cannot run.

## Capabilities

### New Capabilities
- `avatar-pose-view`: the 3D hero view in the character screen: rendering path, rotation, poses, gear, motion rules, budgets, fallback.

### Modified Capabilities
None. `character-screen` requirement "Posable avatar" still describes the 2D figure, which stays as the fallback and as the wide-layout callout drawing.

## Out of scope

- New armour models or modular clothes (assets are limited to the sources in `assets-sourcing`).
- Photo mode, screenshots, turntable video, a second camera in the world.
- Animation retargeting beyond the clips the hero already has.
- Moving the player or changing equipment from the 3D view (slot cards do that).

## Impact

- New: `src/game/view/avatarStage.ts` (scene, camera, viewport render, pose and trim control), `src/game/hud/character/avatarView.ts` (placeholder element, pointer and keyboard, fallback).
- Changed: `src/game/hud/character/characterScreen.ts` (mounts the view), `src/game/game.ts` or the render loop (second viewport pass only while the tab is open), `src/game/hud/state.ts` (read-only `equipped` slots already exist in the HUD store; a probe block for tests).
- Packages: none. Rendering code imports only `three/webgpu` and `three/tsl` (rule 1). The sim is untouched (rules 3 to 5).
- Look and feel: the owner signs off the view (rule 13).
