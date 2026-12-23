---
name: hot-swap-modules
description: Use when adding a new game system module, or when making code reload during development without restarting the game (Vite HMR hot swap).
---

# System modules and hot swap

Describes the code as built. Read `src/game/boot.ts` (last block) and `src/game/game/levelViews.ts` before changing it.

## Module shape

One factory per file. It returns the running part and undoes everything in `dispose()`:

```ts
export function createThing(deps: ThingDeps) {
  return {
    update(dt: number) {},
    dispose() {}, // listeners, scene objects, GPU resources
  };
}
```

- State that must survive belongs in the ECS world or a store, not in module variables.
- Modules have no `serialize`, `hydrate` or registry of running instances. Do not add them.
- Heavy systems are separate chunks behind a dynamic `import()`.

## What swaps

`boot.ts` accepts changes that reach `registry.ts`, `view/level/index.ts` or `view/actors/index.ts`. It loads the views again and calls `game.hotSwapViews(next)`, which rebuilds all views for the same simulation. The ECS world, the renderer and the HUD stay.

- A failed swap calls `import.meta.hot.invalidate()`, which reloads the page.
- Any other changed module reloads the page. The character is saved when the page is left (`storage/leaveSave.ts`).
- Edits in `src/sim` never swap: the running world would keep the old systems.

## Check

After a swap `window.__game.snapshot()` must equal the snapshot from before the edit, apart from what the edit intended to change. Two instances of one view must never run at once.
