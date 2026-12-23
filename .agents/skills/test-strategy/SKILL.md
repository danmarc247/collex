---
name: test-strategy
description: Use when writing or choosing tests - unit, integration, performance (benchmarks, frame budgets) or concurrency (race conditions, workers, many clients) - or turning OpenSpec scenarios into tests.
---

# Tests: unit, integration, performance, concurrency

One runner family covers all four. Every example below was run on the pinned versions.

| Kind | Framework | Runs in | Files | Command |
|---|---|---|---|---|
| Unit | `vitest@5.1.2` + `fast-check@5.0.1` | Node | `tests/unit/**/*.test.ts` | `npm test` |
| Integration, logic | `vitest` | Node | `tests/unit/**/*.int.test.ts` | `npm test` |
| Integration, browser | `vitest` browser mode with `@vitest/browser-playwright@5.1.2` | real Chromium | `tests/browser/**/*.browser.test.ts` | `npm run test:browser` |
| End to end | `@playwright/test@1.66.1` | real Chromium | `tests/e2e/` | `npm run e2e` |
| Performance | `vitest bench` | Node | `tests/bench/**/*.bench.ts` | `npm run bench` |
| Concurrency, async code | `fast-check` scheduler | Node | `*.race.test.ts` | `npm test` |
| Concurrency, multiplayer | `@colyseus/testing@0.18.6`, `@colyseus/loadtest@0.18.4` | Node | `server/tests/` | `npm test` |

Every OpenSpec scenario maps to at least one test named after it.

**Playthroughs.** `tests/unit/playthrough/templates/` plays the characters of the Debug console through the
Zone of their level with ordinary actions. Unit tests run a quick selection; run `npm run test:playthrough`
(all 21, about 4 minutes) after changing gear, skills, enemies, level layout or damage.

## Unit

- Target: `src/sim`. Build a small world, call `step()`, assert on traits.
- Property tests for anything with a seed or many inputs. `fast-check` has no default export:

```ts
import * as fc from 'fast-check';
test('generator is a pure function of the seed', () => {
  fc.assert(fc.property(fc.integer(), (s) => expect(gen(s)).toEqual(gen(s))), { numRuns: 100 });
});
```

- Browser-only modules (`zzfx`, `nipplejs`) must not be imported by anything a Node test loads.

## Integration

Logic, in Node: several systems together over many steps (movement + physics + navigation), save and load round trips, story walks. Rapier and recast run in Node unchanged.

Browser, for code that needs WebGL, Web Audio, IndexedDB or workers. Config:

```ts
// vitest.browser.config.ts
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
export default defineConfig({ test: { include: ['tests/browser/**/*.browser.test.ts'],
  browser: { enabled: true, headless: true, screenshotFailures: false,
    provider: playwright({ launchOptions: { channel: 'chrome',   // omit channel to use Playwright's Chromium
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } }),
    instances: [{ browser: 'chromium' }] } } });
```

```ts
test('renderer boots on the WebGL 2 fallback and draws', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.render(scene, camera);
  expect((renderer.backend as any).isWebGPUBackend).toBeFalsy();
});
test('save round trip in real IndexedDB', async () => { await set('k', data); expect(await get('k')).toEqual(data); });
```

`npm run test:browser` is `vitest run -c vitest.browser.config.ts`. Use it for engine modules in isolation. Whole-game checks stay in Playwright e2e (skill `verify-game`).

## Performance

Benchmarks in this Vitest version come from the test context, not a top-level `bench` import:

```ts
import { test, expect } from 'vitest';
test('sim step cost', async ({ bench }) => {
  const r = await bench.compare(
    bench('step, 100 bodies', () => { small.step(); }),
    bench('step, 500 bodies', () => { large.step(); }),
  );
  expect(r.get('step, 100 bodies')).toBeFasterThan(r.get('step, 500 bodies'));
  expect((r.get('step, 500 bodies') as any).latency.mean).toBeLessThan(2);   // ms
});
```

Run with `vitest bench --run`; `--reporter=verbose` prints the table (hz, mean, p99).

What to measure where:

- **Sim cost** (step time, generator time, pathfinding): benchmarks in Node. Budget: all sim work for one step well under 4 ms on the owner's machine. Absolute numbers differ per machine, so compare against a baseline from the same machine, or assert ratios.
- **Render load**: deterministic counters, checked in e2e on every commit: `renderer.info.render.drawCalls`, `.triangles`, loaded bytes, entity count from `snapshot()`. These do not depend on the machine.
- **Frame time**: only meaningful on a real GPU. Cloud sessions render in software (about 13 frames per second in testing). On the owner's machine, `await __game.bench(600)` without `forceWebGL` reports mean, 95th percentile and worst frame; record it in the bead, do not gate CI on it. Method and tools: skill `performance-budgets`.
- **Download size**: after `vite build`, check chunk sizes against the budget in `GAME.md`; break them down per package with `rollup-plugin-visualizer`.
- **Leaks**: `renderer.info.memory` and the JS heap after load and unload cycles (soak test in `performance-budgets`).

Benchmarks are not part of `npm run verify`. Run them when a change touches a hot path and paste the table into the bead.

## Concurrency

In a browser game this means: async results arriving in an unexpected order, workers, and several players or agents acting at once.

**Async races** (loading, saving, scene switches): `fast-check`'s scheduler runs the same code under many interleavings.

```ts
import * as fc from 'fast-check';
test('last requested level wins under every interleaving', async () => {
  await fc.assert(fc.asyncProperty(fc.scheduler(), async (s) => {
    const loader = makeLoader(s.scheduleFunction(async (id: string) => 'level:' + id));
    const a = loader.load('a'); const b = loader.load('b');
    await s.waitAll(); await Promise.all([a, b]);
    expect(loader.current).toBe('level:b');
  }), { numRuns: 200 });
});
```

In testing this found the bug in a loader that let the slower response win, and passed for the fixed loader. Write the async dependency as an injected function so the scheduler can control it.

**Workers**: a browser-mode test that posts many jobs and checks every reply. `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` works under Vitest browser mode.

**Many clients** (only with multiplayer):

```ts
import { boot } from '@colyseus/testing';
const colyseus = await boot(defineServer({ rooms: { game: defineRoom(GameRoom) } }));
const room = await colyseus.createRoom('game', {});
const clients = await Promise.all(Array.from({ length: 8 }, () => colyseus.connectTo(room)));
await Promise.all(clients.map(async (c) => { for (let i = 0; i < 25; i++) c.send('pickup'); }));
// after the next patch: expect(room.state.score).toBe(200)  -> no lost updates
await colyseus.shutdown();
```

Eight clients sending 200 messages lost none in testing. For load beyond a test (hundreds of clients) use `@colyseus/loadtest` (not run in testing; read its README).

**Not concurrency testing**: `test.concurrent` only runs tests in parallel to save time. Do not use it on tests that share a world or a server.

## Rules

- Tests are deterministic: fixed seeds, stepped time, no sleeps except where a network round trip needs a short wait.
- A failing property test prints a seed and a counterexample. Add that case as a plain regression test before fixing.
- Do not weaken or delete a test to get a change through. If the spec changed, change the spec first.
