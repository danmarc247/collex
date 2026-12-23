# Verification Traceability: performance-and-d3-best-practices

On 23 December 2026 the resolution governor passed ten unit checks. Chromium ran
60 flashes while the render scale reached 0.6 and recovered to 1 without linking
more shaders. `tests/browser/renderer.browser.test.ts` also checks that the benchmark
reports the final scale independently of pixel ratio. A production WebGL 2 probe
reported scale 1 at pixel ratio 0.85 for all three phases with no runtime faults
(Collex-yrdn.8). The fight averaged 56.9 FPS and missed the frame-time target.

The [character sheet and combat captures](../../../../docs/engineering/quality-gates.md#character-sheet-and-combat-verification)
show the fixtures. Chromium observed zero selector calls during 12 animated frames
after caching the avatar bones, radar dots, bar geometry and comparison cells.
The same probe previously counted 648 calls. `tests/browser/chartTweens.browser.test.ts`
also replaces the preview during a tween and reorders the comparison stats.
`tests/browser/debugView.browser.test.ts` checks that the Library Lab timer stops
when the document hides or its tab unmounts.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| D3 visualizations use narrow adapter and keyed join without DOM rebuild | `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — zero modules under src/ import from the 'd3' root barrel · d3-* sub-packages are only imported in d3Adapter.ts · librarySamples.ts routes D3 imports through ../character/d3Adapter · d3Adapter.ts exports narrow D3 symbols required by librarySamples.ts |
| Combo steps and item cards preserve DOM node identity across updates | `tests/browser/chartTweens.browser.test.ts` and `tests/browser/characterScreen.browser.test.ts` | Collex-yrdn.1 | Chromium passed 2026-12-23. Combo values update in place. The active inventory keeps the same focused button through calibration, lock, insertion and view changes. Scrip updates went from 80 bag mutations to zero. The standalone cards were retired. |
| Unchanged HUD store ticks trigger zero stat-viz redraws | `tests/browser/characterScreen.browser.test.ts` and `tests/unit/hud/tickerPause.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 52da604c — 60 unchanged store updates with no chart writes or Object.entries calls. Unified sheet XP bar tested in Chromium and standalone XP ring tested separately. |
| Previewing or equipping an item updates only affected visualizations | `tests/browser/characterScreen.browser.test.ts` and `tests/unit/hud/tickerPause.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 52da604c — Hovering a weapon changes radar and comparison deltas with zero XP mutations. Unified sheet uses a bar. Separate XP ring test verifies unchanged progress skips writes. |
| Closing inventory or switching to GEAR tab cancels character RAF ticker | `tests/browser/characterScreen.browser.test.ts` and `tests/unit/hud/tickerPause.test.ts` | Collex-yrdn.3 | Chromium and Vitest passed 2026-12-23. Character and gear share a tab. Switching to a registered extension or closing mid-tween clears the frame request. |
| Hidden document visibility suspends HUD animation tickers | `tests/browser/characterScreen.browser.test.ts` and `tests/browser/debugView.browser.test.ts` | Collex-yrdn.3 | Chromium passed 2026-12-23. Hidden charts hold position and resume when visible. The lab starts no hidden timer, runs one while visible and clears it on unmount. |
| Pointer move and frame ticks invoke zero getBoundingClientRect calls | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Open tactical map drag, 60 pointer moves and frames without layout reads |
| Canvas resize updates cached pointer and viewport bounds | `tests/browser/minimap.browser.test.ts` and `tests/browser/resolutionLights.browser.test.ts` | Collex-yrdn.4 | Vitest Chromium passed 2026-12-23 — Map coordinates and camera follow CSS resize. Moving displays updates density alone. Each adaptive step resets the buffer once with no layout reads. |
| High-frequency sparkline redraws allocate zero new SVG elements | `tests/browser/sparkline.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — High-frequency sparkline redraws allocate zero new SVG elements |
| Hub and combat scenes stay at or below 300 draw calls | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Hub, tenement, foundry and stacks after 30 steps and one frame each, at most 300 calls and 500,000 triangles |
| Spawning 30 enemies scales draw calls sub-linearly via instancing | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Five enemy kinds, six of each, at most 300 calls after spawning and throughout combat |
| Steady-state render sync allocates zero Three math objects or output arrays | `tests/browser/viewAllocations.browser.test.ts` | Collex-yrdn.6 | Vitest Chromium passed 2026-12-23 — 60 steady updates with a visible hit and loot reused both output arrays. Game imports constructed no Three vectors, matrices, quaternions or colors after warmup. |
| Combat hit bursts reuse pooled particle systems without allocation | `tests/unit/engine/quarksPool.test.ts` | Collex-yrdn.7 | Vitest passed 2026-12-23 — 50 staggered and simultaneous bursts retained all 16 systems without disposal. |
| Point light count in scene stays constant during combat flashes | `tests/browser/resolutionLights.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Same pooled light identities through 60 explosion, muzzle and static flashes |
| Sustained over-budget frames step resolution scale down smoothly | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 5ceb9c46 — Sustained over-budget frames step resolution scale down smoothly |
| Adaptive scale changes keep RenderPipeline node graph compiled | `tests/browser/resolutionLights.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Adaptive resizing to 0.6 and back after warmup, zero node builds and shader links |
| Vitest bench enforces HUD sync and D3 memoization budgets | `tests/bench/perf.bench.ts` | Collex-yrdn.9 | Vitest bench passed 2026-12-23 — HUD sync averaged 0.0145 ms with 60 awake enemies. The 1,000 unchanged updates averaged 0.679 ms including equipment and preview signatures, with zero chart or column redraws. |
| Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2 | `tests/e2e/sector1Bench.spec.ts` | Collex-8xyg | Playwright passed the software criterion on 2026-12-23 at cefce59f. SwiftShader at 160 × 90 with 30 enemies rendered all 60 frames. CPU p95 was 9.1 ms against the 12 ms allowance, frame p95 was 176.5 ms, and peak draws were 90. Hardware pacing is still outside budget, see Collex-imn7. |

## Integrated run on 23 December 2026

A clean checkout of `fccc1595` passed `npm run verify` in one run. TypeScript,
Biome, module boundaries, file size limits, the production build and the trace
baseline passed. Vite still warned about large chunks. The subsequent
`npm run bench` used the same checkout.

```text
Unit        4996 passed | 2 skipped | 1 todo
Chromium     849 passed
Playwright   104 passed (17.8m)
OpenSpec     186 passed, 0 failed
Bench          4 passed
```
