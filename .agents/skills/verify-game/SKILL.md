---
name: verify-game
description: Use before every finished commit and whenever a test, build, snapshot or screenshot check fails - explains the verification loop, the test hooks, headless browser flags and how to update golden files.
---

# Verification loop

`npm run verify` runs these in order and stops at the first failure:

1. `tsc --noEmit`: 0 errors.
2. `biome check`.
3. `vitest run`: unit and Node integration tests, property tests, race tests.
4. `vitest run -c vitest.browser.config.ts`: engine integration tests in real Chromium.
5. `vite build`.
6. Playwright boots the deterministic URL, waits for `window.__game.ready`, asserts `window.__game.error === null` and no console errors.
7. For each scene in `tests/e2e/boot.spec.ts`: 30 steps, one frame, check `window.__game.snapshot()` (errors, budgets), then compare the 3D picture with `tests/golden/scene-<scene>.webp`. The level hashes in `tests/golden/levels.json` belong to the unit tests of step 3.
8. A second boot without `forceWebGL` asserts `snapshot().backend === 'webgpu'` when the environment offers WebGPU. This checks initialization only.
9. `npx openspec validate --all`: every open change and spec is well formed.

Which test goes where, and benchmarks (not part of this loop): skill `test-strategy`.

## Test hooks

```ts
window.__game = { ready, error, snapshot(), step(n), frame(), setActions(a), setCamera(name), bench(frames) };
```

- Present with `?test=1` in every build, also the production build that `npm run e2e` tests, and always in dev (`src/game/boot.ts`).
- `snapshot()` returns plain JSON: seed, tick, flow state, entity summary, backend, draw calls, triangles.
- In test mode the frame loop does not advance the simulation; only `step(n)` and `frame()` do. With a wall-clock loop, two identical runs produced different step counts and different screenshots.
- `step(n)` is synchronous and touches the simulation only. `await frame()` steps once, waits for the next animation frame and renders once. `await setCamera(name)` renders once too. Take screenshots only after one of these has resolved.
- The renderer redraws the scene at most once per browser animation frame. Several render calls in one synchronous block redraw only once; in testing this made a naive benchmark report 0.18 ms per frame.
- `renderer.info.render.drawCalls` and `.triangles` count the current animation frame. Read them after exactly one render.
- `snapshot()` contains no timings (boot time, frame time). Two fresh pages after the same steps then give identical snapshots and byte-identical screenshots; with a boot time inside, the snapshots differed.
- Boot URL: `/?test=1&seed=7&scene=<id>&forceWebGL=1`.

## Headless browser

Tested launch options (software rendering, no GPU needed):

```ts
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  channel: 'chrome',                    // omit to use Playwright's own Chromium
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url);
await page.waitForFunction(() => window.__game && (window.__game.ready || window.__game.error));
```

- A WebGPU canvas screenshots as a blank image in headless mode. All pixel comparisons use `forceWebGL=1`.
- WebGPU without a GPU (open the game without `forceWebGL`): use `channel: 'chromium'` and add `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --use-vulkan=swiftshader --enable-features=Vulkan` to the options above. With only some of these flags every WebGPU canvas drops its device ("Instance dropped"), which is not a game bug. Check `snapshot().backend === 'webgpu'`.
- Software rendering is slow: keep test scenes small and the viewport at 640 x 360.
- A missing favicon logs a 404 console error; add one or filter that message.
- An agent on the owner's machine with a real browser also opens the game without `forceWebGL` and looks at the WebGPU result.

## Playing the real app with saves

`?test=1` has no saves, no title screen and no wall clock. To check saves, reloads or the title screen, use a dev server without `test=1`: `window.__game` is still there, and saves go to IndexedDB (`keyval-store`, `collex:save:slot:0`, `collex:story:slot:0`).

- Run a copy of the tree with its own config that sets `cacheDir`. A copy whose `node_modules` is a symlink otherwise rewrites `node_modules/.vite` of the shared checkout, which the running dev servers use.
- `scene=tenement` and `scene=foundry` load a bare map, not a campaign Zone: no Zone XP budget, floors or boss. For a real Sector II Zone open `/?seed=7&scene=hub&depth=1&forceWebGL=1` and press "Skip to Sector I".
- `window.dispatchEvent(new CustomEvent('collex:autoplay-toggle', { detail: { enabled: true } }))` lets the bot fight while `step(n)` runs ahead.
- Use a viewport of 1280 x 720. At 640 x 360 the title buttons lie outside the page.

## Golden files

- `levels.json` is exact. The pictures `scene-*.webp` (640 x 360, WebGL 2, seed 7, camera `play`) may differ in 100 pixels; the measurements behind this are in `playwright.config.ts`. Two loads are identical, so any difference on the same machine has a cause.
- Compare only the pictures: `npm run test:visual` (needs a build). Take them again: `npm run test:visual:update` (builds first), then look at all five files before you commit them.
- The pictures leave out the interface: its place title and hints fade by wall-clock time. They do not notice a light only 10 % darker, or anything outside the view of the camera.
- A failed comparison leaves `-expected`, `-actual` and `-diff` pictures in `test-results/`; GitHub keeps them as the artifact `e2e-<shard>-...`.
- Update goldens only when the change in output is intended, in the same commit, and say why. Never update goldens to make an unexplained failure pass: find the cause first.

## When something fails

- Type errors after adding a package: check it ships types; if not, add a small `.d.ts` in `src/types/`.
- "does not provide an export" or "not exported": read the package's `exports` in its `package.json`. Known cases: `pure-rand` (deep imports only), `fast-check` (`import * as fc`), `zustand` (`zustand/vanilla`).
- A module that fails only in unit tests is probably browser-only (`zzfx`, `nipplejs`): keep it out of `src/sim` and import it dynamically.
- A blank or black screenshot: confirm `forceWebGL=1`, that `await renderer.init()` ran, and that the loop calls `pipeline.render()`.
- Different results between runs: look for wall-clock time, `Math.random()` or iteration over unordered data in `src/sim`.

## What the bead or hand-back report shows

- Result of `npm run verify`.
- The bead id and, for behaviour changes, the OpenSpec change name.
- One screenshot of the changed scene (before and after when visuals changed).
- Snapshot diff when goldens changed.
- New packages and new asset sources, each with one line of reason.
- Anything a skill marked as not tested that this change exercised, with the outcome.
