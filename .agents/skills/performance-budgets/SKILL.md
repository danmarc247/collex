---
name: performance-budgets
description: Use when measuring or improving frame time, load time, download size or memory, setting device tiers, moving work into a web worker, hunting hitches or memory leaks, or running a soak test.
---

# Performance and stability

Budgets live in `GAME.md` under Quality bar. This skill says how to measure against them and which tool measures what.

Before a renderer, asset or performance change is finished, a subagent checks it against `optimization-checklist.md` (this folder).

## What can be measured where

| Quantity | Tool | Cloud session | Real GPU machine |
|---|---|---|---|
| Draw calls, triangles | `renderer.info.render` | yes, exact | yes |
| GPU memory in use | `renderer.info.memory` (`texturesSize`, `attributesSize`, counts) | yes, exact | yes |
| Simulation cost | `vitest bench` (skill `test-strategy`) | relative only | yes |
| CPU time per frame | `performance.now()` around step and render | relative only | yes |
| Real frame time | intervals between animation frames | no (software rendering, about 13 fps in testing) | yes |
| GPU time per frame | `THREE.GPUTimer` (r188; `trackTimestamp` is gone), read through `(await __game.bench(300)).gpuMs`, the Debug overlay or `scripts/profile-webgpu.mjs`. Without `timestamp-query` they say `not available`. The card clocks up and down: compare two builds in turns, never two separate runs. `npm run bench` runs in Node and has no GPU time | no | yes |
| Slow-device behaviour | CDP `Emulation.setCPUThrottlingRate` | yes | yes |
| Where time goes | `browser.startTracing(page, { path })`, open the file in Chrome DevTools | yes | yes |
| Time to first playable | `performance.mark` and `performance.measure` | relative only | yes |
| Download size by package | `rollup-plugin-visualizer@7.3.0` | yes | yes |
| JS heap growth | CDP `HeapProfiler.collectGarbage` then `Performance.getMetrics` | yes | yes |

Everything marked yes in the cloud column was run in testing.

## Rules the measurements depend on

- The renderer redraws the scene at most once per browser animation frame. Rendering in a synchronous loop redraws only once and gives nonsense numbers. Hooks that render wait for a frame: `await new Promise(requestAnimationFrame)`.
- `renderer.info.render.drawCalls` and `.triangles` are per animation frame and reset by the renderer's own loop. Read them after exactly one render in that frame.
- Timings never go into `snapshot()`; they differ between runs and would break golden comparisons.
- `performance.now()` around a render call measures CPU submission only. The GPU finishes later. Real frame time comes from frame intervals on real hardware.

## Hooks

```ts
__game.bench = async (frames) => {            // returns stats, never stored in snapshot
  const cpu = [], gap = []; let last = await raf();
  for (let i = 0; i < frames; i++) { const now = await raf(); gap.push(now - last); last = now;
    const t = performance.now(); step(); render(); cpu.push(performance.now() - t); }
  return { cpuMs: stats(cpu), frameMs: stats(gap), drawCalls: info.render.drawCalls, triangles: info.render.triangles };
};
```

Report mean, 95th percentile and worst frame. The worst frame is the hitch budget.

## Gates

- Every commit, in the cloud: draw calls, triangles, texture bytes and entity count per scene against the tier budgets; chunk sizes after build.
- On the owner's machine with a real GPU: `bench(600)` per scene without `forceWebGL`, at 1x and at 4x CPU throttle, plus first-playable time. Paste the numbers into the bead. Run it as a GitHub Actions self-hosted runner job or by hand (runner setup not tested here).
- A fast GPU hides problems. Judge the mid tier with CPU throttling and a lowered resolution scale, or on a real mid-tier device.

## Device tiers

Pick at boot from `navigator.gpu`, adapter limits and a two-second `bench`. A tier sets resolution scale (`renderer.setPixelRatio`), shadow map size, which post effects run, and detail distances. Let the player override it in settings. If frame time stays over budget for a few seconds, step the resolution scale down; step up again only slowly.

## Download size

```ts
import { visualizer } from 'rollup-plugin-visualizer';
plugins: [visualizer({ filename: 'dist/stats.json', template: 'raw-data', gzipSize: true })]
```

Measured with everything imported eagerly (gzip): Rapier 1,607 kB, three 446 kB, recast 232 kB, Tone.js with its audio shim 160 kB. Therefore: physics, navigation, audio and story load with dynamic `import()` after the first frame, never in the boot chunk.

## Workers

Move simulation or generation off the main thread when one step no longer fits the 4 ms budget. Tested pattern with `comlink@4.4.2`, Rapier inside the worker, results returned as a transferred buffer:

```ts
// physics.worker.ts
import * as Comlink from 'comlink';
const api = { async init(n) { /* RAPIER.init(), build world */ },
  step(steps) { /* world.step() x steps */ const out = new Float32Array(count * 3); /* fill */ return Comlink.transfer(out, [out.buffer]); } };
export type PhysicsApi = typeof api; Comlink.expose(api);
// main thread
const physics = Comlink.wrap<PhysicsApi>(new Worker(new URL('./physics.worker.ts', import.meta.url), { type: 'module' }));
```

- Two workers given the same steps returned identical results.
- Transferred buffers need no special response headers, so this works on any static host. Shared memory between threads does need them; do not design for it unless the host in `GAME.md` can send them.
- The worker owns the world; the main thread sends actions and receives transforms. One message per step, not per body.

## Stability

Leak check, tested: after a load and unload cycle, `renderer.info.memory` must return to its baseline.

- Objects disposed properly: geometries 17 to 17, bytes unchanged.
- Same objects without `dispose()`: geometries 17 to 57, textures 19 to 59. The counter catches it.
- `renderer.info.memory` misses one leak: three r188 keeps a render object, with the mesh, its bones and its arrays, for every mesh drawn, until the material or the mesh sends `dispose`. Disposing the geometry is not enough. For a mesh that leaves for good while its material stays, call `dropDrawn` (`src/engine/forgetDrawn.ts`). Check with `renderer._objects._renderObjects.size` (`tests/browser/forgetDrawn.browser.test.ts`).

Soak test (e2e, nightly or before a release): load and unload each level 20 times and play 10 minutes of scripted input with `step`; fail when geometry or texture counts or bytes end above baseline, or when the JS heap after a forced collection keeps growing between cycles.

```ts
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
await cdp.send('HeapProfiler.collectGarbage');
const heap = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value;
```

Crash screen: `window.onerror`, `unhandledrejection` and `renderer.onDeviceLost` lead to one HTML overlay that saves what it can, shows a short message and offers reload. The same handler sets `__game.error` so tests fail loudly.

## Stalls outside the game's code

If a frame is late but `cpuMs` is not, trace the browser with the `disabled-by-default-skia.shaders` category. Chromium compiles page-paint programs the first time a kind of HTML or CSS edge is drawn, up to 107 ms each, once per browser start (Collex-urj3.11). `src/game/boot/paintWarmup.ts` triggers the known one while loading. Test such a primer inside the running game, in a fresh browser, with one visible window: covered windows do not paint.

## When a budget is exceeded

1. Measure first; name the scene, tier and number in the bead.
2. Too many draw calls: instance or batch, merge static meshes, cut shadow casters and lights.
3. Too many triangles: detail levels, simplify in the asset pipeline.
4. Too much texture memory: smaller textures, KTX2, fewer unique materials.
5. CPU: profile with a trace, then fix the hot system or move it to a worker.
6. Never raise a budget in `GAME.md` without the owner.
