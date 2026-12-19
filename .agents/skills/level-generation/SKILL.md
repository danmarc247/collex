---
name: level-generation
description: Use when creating or changing procedural generators for levels, dungeons, terrain, worlds or item placement, or when GAME.md enables procedural levels.
---

# Procedural level generation

Only build this when `GAME.md` says procedural levels: yes. Hand-made levels use step 1 (the schema) and skip the rest.

## Pipeline

1. **Level as data.** A `zod` schema describes a level: seed, generator version, rooms or tiles, connections, spawns, locks and keys, kit piece ids. The game loads levels only through this schema.
2. **Pure generators.** `generate(seed, params) => Level` in `src/sim`. Same seed and version give the same level, byte for byte. No `Math.random()`, no time, no reading of scene state.
3. **Validators.** Start-to-goal connectivity on the room graph, every key reachable before its lock, a walkable path on the built navmesh, and budgets (triangles, draw calls, entity count).
4. **Repair or reject.** On failure repair once; otherwise derive the next seed and retry. Stop after 20 attempts and fail loudly.
5. **Assembly.** Place modular kit pieces from the asset manifest (instanced). Then bake once: static physics colliders, BVH, navmesh.
6. **Tests.** A property test "every seed yields a valid level" and golden hashes of the level JSON for a few fixed seeds.

## Building blocks

Randomness (`pure-rand@8.4.2`, deep imports only, no root export):

```ts
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';
import { uniformInt } from 'pure-rand/distribution/uniformInt';
const rng = xoroshiro128plus(seed);
const n = uniformInt(rng, 3, 8);                 // advances rng
```

Noise (`simplex-noise@4.0.3`), seeded from the same generator:

```ts
import { createNoise2D } from 'simplex-noise';
const noise = createNoise2D(() => uniformInt(rng, 0, 0xffffff) / 0x1000000);
const h = noise(x * 0.05, z * 0.05);             // -1..1
```

Layout and graphs:

- `d3-delaunay@6.0.6`: `Delaunay.from(points)`, `.triangles`, `.voronoi(bounds)` for room adjacency and region maps.
- `graphology@0.26.0` (install `graphology-types` too): `new Graph({ type: 'undirected' })`, `addNode`, `addEdge`, `neighbors` for the room graph and reachability walks.

Geometry:

- `manifold-3d@4.0.0` for boolean operations on solids:

```ts
import Module from 'manifold-3d';
const wasm = await Module(); wasm.setup();
const shape = wasm.Manifold.cube([2, 2, 2], true).subtract(wasm.Manifold.sphere(1.2, 32));
const mesh = shape.getMesh();                    // mesh.vertProperties, mesh.triVerts, mesh.numProp
```

  Tested in Node. In the browser its wasm file needs an explicit URL (not tested): check the package README before use.
- `@dgreenheck/ez-tree@1.1.0` for trees (not executed in testing; confirm it renders under the WebGPU renderer before relying on it).

Reachability on the real geometry: build the navmesh as shown in the `game-systems` skill and call `computePath` from start to goal.

Property tests (`fast-check@5.0.1`, no default export):

```ts
import * as fc from 'fast-check';
test('every seed yields a valid level', () => {
  fc.assert(fc.property(fc.integer(), (seed) => validate(generate(seed, params)).ok), { numRuns: 200 });
});
```

## Rules

- One RNG per concern (layout, loot, decoration), each derived from the level seed, so tuning one does not reshuffle the others.
- Bump the generator version whenever output for an existing seed would change, and regenerate goldens in the same commit.
- A language model may propose level JSON while developing. Its output goes through the same schema and validators and is committed as data. The running game never calls a model.
- Keep generation off the main thread or split it across frames if it takes more than a few milliseconds.
