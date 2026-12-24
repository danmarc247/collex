---
name: game-systems
description: Use when writing game logic in this project - ECS traits and systems, the fixed-step loop, physics, raycasts, navigation, seeded randomness, app flow states, HUD store, events or save games.
---

# Game systems

## Frame loop

```ts
const STEP = 1 / 60; let acc = 0;
renderer.setAnimationLoop(() => {
  timer.update();
  if (!testMode) acc += Math.min(timer.getDelta(), 0.1);
  while (acc >= STEP) { step(world, actions, STEP); acc -= STEP; }
  syncRender(world);            // ECS -> Object3D, mixers, particles, camera
  pipeline.render();
  syncHud(world);               // a few values into the HUD store
});
```

- In test mode nothing accumulates; `window.__game.step(n)` calls `step()` n times. A wall-clock loop gave different results on identical runs.
- `step()` lives in `src/sim` and imports no `three` and no DOM, so tests and a server can run it.

## Who owns what

- `koota` world (`sim.world`): all entity state.
- `xstate` actor (`src/game/flow.ts`): app flow (`title`, `playing`, `paused`, `dead`).
- `zustand/vanilla` store (`src/game/hud/index.ts`): HUD view model, written once per frame from the ECS (`src/game/hudSync.ts`).
- `sim.events` (`src/sim/world/events.ts`): typed one-shot `SimEvent` list populated by `step()` (cleared at the start of each step) and passed directly by `src/game/game/present.ts` to views, audio, narrator, and camera/hit-stop feedback. Simulation systems communicate through ECS traits and `sim.events`, never through an event bus.
- `nanoevents` (`src/engine/bus.ts`, `gameBus`): presentation and debug messages only (`level:built`, `stats:toggle`, `debug:inspector*`), never simulation systems.
- No value has two sources of truth.

## ECS (`koota@0.6.6`)

```ts
import { createWorld, trait } from 'koota';
const Position = trait({ x: 0, y: 0, z: 0 });
const Velocity = trait({ x: 0, y: 0, z: 0 });
const IsPlayer = trait();
const world = createWorld();
const e = world.spawn(Position, Velocity({ x: 1, y: 0, z: 0 }), IsPlayer);
world.query(Position, Velocity).updateEach(([p, v]) => { p.x += v.x * dt; });
e.get(Position); e.set(Position, { x: 0, y: 1, z: 0 }); e.has(IsPlayer);
```

Query modifiers `Not`, `Or` are exported. Change tracking uses factories `createAdded()`, `createChanged()`, `createRemoved()` (read the types before use).

## Flow, store, events

```ts
import { setup, createActor } from 'xstate';
const flow = createActor(setup({}).createMachine({ initial: 'title',
  states: { title: { on: { START: 'playing' } }, playing: { on: { PAUSE: 'paused', DIED: 'dead', TITLE: 'title' } }, paused: { on: { RESUME: 'playing', TITLE: 'title', DIED: 'dead' } }, dead: { on: { RESPAWN: 'playing', TITLE: 'title' } } } }));
flow.start(); flow.send({ type: 'START' });

import { createStore } from 'zustand/vanilla';
const hud = createStore(() => ({ hp: 100 }));           // hud.subscribe(render); hud.setState({ hp: 90 })

// Simulation events: sim/systems push into sim.events (cleared at the start of step()),
// and src/game/game/present.ts passes them to views, audio, narrator, and feedback.
sim.events.push({ type: 'stim' });

// Cross-module presentation/debug bus (src/engine/bus.ts, nanoevents):
import { gameBus } from '../engine/bus';
const off = gameBus.on('stats:toggle', () => {}); gameBus.emit('stats:toggle');
```

## Physics (`@dimforge/rapier3d-compat@0.21.0`)

```ts
import RAPIER from '@dimforge/rapier3d-compat';
await RAPIER.init();
const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); physics.timestep = 1 / 60;
physics.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.1, 10).setTranslation(0, -0.1, 0));
const body = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0));
physics.createCollider(RAPIER.ColliderDesc.ball(0.3), body);
physics.step();                                         // exactly once per sim step
const t = body.translation();                           // copy into the entity's Position trait
```

- Character movement: `physics.createCharacterController(0.01)` and `computeColliderMovement`.
- Static level geometry: `ColliderDesc.trimesh(vertices, indices)`, built once after level load.
- `physics.takeSnapshot()` returns bytes for a save.
- Same build with the same steps gives identical positions on one machine. Do not assume identical results across machines.
- The package embeds its WebAssembly and is large: load it with dynamic `import()`.

## Queries against render geometry (`three-mesh-bvh@0.10.1`)

```ts
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;       // patch once at startup
mesh.geometry.computeBoundsTree();
raycaster.firstHitOnly = true;
```

One owner per query type: Rapier for dynamics, character movement and gameplay raycasts; BVH for picking, camera collision and line of sight against visible meshes.

## Navigation (`recast-navigation@0.44.0`)

```ts
import { init, NavMeshQuery } from 'recast-navigation';
import { threeToSoloNavMesh } from '@recast-navigation/three';
await init();
staticMeshes.forEach((m) => m.updateMatrixWorld());
const { success, navMesh } = threeToSoloNavMesh(staticMeshes, { cs: 0.2, ch: 0.2 });
const { path } = new NavMeshQuery(navMesh).computePath({ x: -5, y: 0, z: -5 }, { x: 5, y: 0, z: 5 });
```

Build once after a level loads or is generated, never per frame. Moving crowds: `Crowd` from the same package.

## Seeded randomness (`pure-rand@8.4.2`)

```ts
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';
import { uniformInt } from 'pure-rand/distribution/uniformInt';
const rng = xoroshiro128plus(seed);
const roll = uniformInt(rng, 0, 99);                    // advances rng
```

- Version 8 has no root export: `import ... from 'pure-rand'` fails. Use the deep paths.
- One generator per domain (level, loot, effects), each derived from the master seed, so adding a roll in one domain does not shift the others.
- Seeded noise: `createNoise2D(() => uniformInt(rng, 0, 0xffffff) / 0x1000000)` from `simplex-noise`.

## Saves (`zod@4.6.7`, `idb-keyval@6.3.0`)

```ts
import { z } from 'zod'; import { get, set } from 'idb-keyval';
const Save = z.object({ v: z.literal(1), seed: z.number(), tick: z.number(), ecs: z.unknown(), flow: z.unknown(), story: z.string().optional() });
await set('save', data);
const parsed = Save.safeParse(await get('save'));       // validate before use, migrate by v
```

A save holds seed, tick, ECS data, `flow.getPersistedSnapshot()`, RNG states and, if used, `story.state.ToJson()` and `physics.takeSnapshot()`.

## Tests

Unit-test systems by calling `step()` on a small world. `fast-check` has no default export: `import * as fc from 'fast-check'`.
