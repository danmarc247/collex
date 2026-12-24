---
name: content-standards
description: Use when adding or reviewing game content - checking a model against triangle, material, texture and size budgets, setting scale, pivot and naming conventions, planning detail levels, or authoring a hand-built level (Blender to glTF).
---

# Content standards

Budgets per asset class live in `GAME.md` under Quality bar. This skill holds the conventions and the check.

## Conventions

- Units: 1 unit = 1 m. Player height from `GAME.md`. Doors, steps and furniture are sized against it.
- Axes as in glTF: +Y up, the front of an object faces +Z.
- Pivot: ground centre for anything that stands (characters, props, kit pieces); geometric centre for things that spin or are held.
- Modular kit pieces snap to a grid (1 m or 2 m). Pieces tile without gaps or overlaps at the grid.
- Names: `class_thing_variant` in lower snake case (`prop_barrel_a`, `kit_wall_door`). Node names the game looks up are listed in the asset manifest.
- One material per prop or kit piece where possible; a shared palette or atlas texture per pack keeps draw calls down.
- Detail levels: required above 5k triangles. Each level about half the triangles of the previous; switch distances with hysteresis (skill `progressive-loading`).
- Texel density from `GAME.md`. A large floor and a small prop next to each other should look equally sharp.
- Collision: simple shapes (box, capsule, convex hull) for moving things; a triangle mesh only for static level geometry. Name collision helpers `col_*` and strip them from the render scene.

## Asset lint

`scripts/asset-lint.mjs <file.glb> <class>` reads a GLB with glTF Transform and compares it with the class budget. Tested on the KayKit knight: it reported 6,952 triangles, 1 material, a 1024 px texture, 41 joints, 76 clips, 2.0 MB.

- Run it on every file written to `public/assets/` (`npm run assets:build` calls it); a failure fails the build.
- It checks triangles, material count, largest texture, file size and joint count for every class, and ground pivot for unskinned assets only. A skinned model's bounding box is taken from its bind pose and is not reliable (the knight reported a height of 3.5 m), so judge character scale in the reference scene instead.
- Budgets are the table in `src/game/view/actors/modelBar.ts`, which the debug tab MODELS reads as well. Keep it at or under the table in `GAME.md`. Enemies are `grunt` or `heavy`, their part kits `parts`, outpost figures `npc`.
- A new enemy, boss or outpost figure goes into `src/game/view/actorReview/registry.ts`; the tests then check its file, clips, pace and foot slide.
- `npx gltf-transform validate` (0 errors) and `inspect` stay part of the pipeline (skill `assets-pipeline`).

## Hand-built levels

Two paths; `GAME.md` says which one the game uses.

**Code and data** (agents can do all of it): a level is a JSON file validated by the level schema, listing kit piece ids, positions on the grid, spawns and triggers. Small games should start here.

**Blender scenes** (owner authors, agents consume). Blender is free and open source; it is not available in cloud sessions, so this path was not run in testing.

- One `.blend` per level under `assets-src/levels/`, exported as GLB.
- Mark gameplay objects with custom properties on the object. The glTF exporter writes them as `extras` when "Custom Properties" is ticked, and `GLTFLoader` copies `extras` into `object.userData` (confirmed in the loader source).

| Custom property | Meaning |
|---|---|
| `spawn = "player"` or an enemy id | spawn point; the object itself is not rendered |
| `trigger = "<event>"` | trigger volume that emits the event |
| `collider = "box" \| "hull" \| "mesh"` | collision shape for this object |
| `kit = "<piece id>"` | replace this placeholder with an instanced kit piece |
| `nav = false` | exclude from the navmesh |

- At load, one function walks the scene, turns marked objects into entities and removes helpers. Unknown properties are an error, not ignored.
- Agents do not edit `.blend` files. To change a Blender-built level they create a bead describing the change, or work on the exported data if `GAME.md` allows it.
- The exported GLB goes through the normal pipeline with the rig-safe flags (no join, no flatten), or named objects and their properties are lost.

## Review

New or changed content appears in the reference scene or an asset viewer scene (`?scene=assets&id=<name>`) with a fixed camera, so the gallery in the bead shows it (skill `review-loop`).
