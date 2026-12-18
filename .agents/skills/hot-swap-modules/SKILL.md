---
name: hot-swap-modules
description: Use when adding a new game system module, or when making code reload during development without restarting the game (Vite HMR hot swap).
---

# System modules and hot swap

The hot-swap pattern below follows the Vite HMR API. It was not executed during stack testing: try it on one module first and note the result in the PR.

## Module shape

One system per file:

```ts
export function create(ctx: GameContext) {
  // set up using ctx.world, ctx.scene, ctx.physics, ctx.bus
  return {
    update(dt: number) {},
    dispose() {},                       // remove listeners, scene objects, physics bodies
    serialize?(): unknown {},           // only transient state not already in the ECS
    hydrate?(data: unknown) {},
  };
}
```

- State that must survive belongs in the ECS world or a store, not in module variables.
- Heavy systems are separate chunks: `const { create } = await import('./physics-system')`.

## Hot swap

1. The renderer, physics world, audio context and ECS world live in one root module that is never hot-replaced.
2. A registry maps system id to its running instance and offers `replace(id, instance, state)`, which calls `hydrate(state)` on the new instance.
3. Each system module ends with:

```ts
if (import.meta.hot) {
  import.meta.hot.dispose((data) => { data.state = system.serialize?.(); system.dispose(); });
  import.meta.hot.accept((next) => {
    if (next) registry.replace(id, next.create(ctx), import.meta.hot!.data.state);
  });
}
```

4. When a change touches the root module or a trait definition, call `import.meta.hot.invalidate()` to force a full reload, then restore from the last save.
5. After a material edit, rebuild the material and set `needsUpdate = true`. Never leave two instances of one system running: `dispose()` must undo everything `create()` did.

## Check

After a hot swap, `window.__game.snapshot()` must equal the snapshot from before the edit, apart from what the edit intended to change.
