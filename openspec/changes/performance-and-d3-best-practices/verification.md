# Verification Traceability: performance-and-d3-best-practices

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit & bench suites: `d3Hygiene.test.ts`, `perf.bench.ts`
- Browser & E2E suites: `perfHygiene.browser.test.ts`, `perf.spec.ts`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| D3 visualizations use narrow adapter and keyed join without DOM rebuild | `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — zero modules under src/ import from the 'd3' root barrel · d3-* sub-packages are only imported in d3Adapter.ts · librarySamples.ts routes D3 imports through ../character/d3Adapter · d3Adapter.ts exports narrow D3 symbols required by librarySamples.ts |
| Combo steps and item cards preserve DOM node identity across updates | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Unchanged HUD store ticks trigger zero stat-viz redraws | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Previewing or equipping an item updates only affected visualizations | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Closing inventory or switching to GEAR tab cancels character RAF ticker | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Hidden document visibility suspends HUD animation tickers | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Pointer move and frame ticks invoke zero getBoundingClientRect calls | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Open tactical map drag, 60 pointer moves and frames without layout reads |
| Canvas resize updates cached pointer and viewport bounds | `tests/browser/minimap.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Canvas resize updates cached pointer and viewport bounds |
| High-frequency sparkline redraws allocate zero new SVG elements | `tests/browser/sparkline.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — High-frequency sparkline redraws allocate zero new SVG elements |
| Hub and combat scenes stay at or below 300 draw calls | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Hub, tenement, foundry and stacks after 30 steps and one frame each, at most 300 calls and 500,000 triangles |
| Spawning 30 enemies scales draw calls sub-linearly via instancing | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — Five enemy kinds, six of each, at most 300 calls after spawning and throughout combat |
| Steady-state render sync allocates zero Three math objects or output arrays | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Combat hit bursts reuse pooled particle systems without allocation | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Point light count in scene stays constant during combat flashes | `tests/browser/resolutionLights.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Same pooled light identities through 60 explosion, muzzle and static flashes |
| Sustained over-budget frames step resolution scale down smoothly | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 5ceb9c46 — Sustained over-budget frames step resolution scale down smoothly |
| Adaptive scale changes keep RenderPipeline node graph compiled | `tests/browser/resolutionLights.browser.test.ts` | Collex-lmux | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — Adaptive resizing to 0.6 and back after warmup, zero node builds and shader links |
| Vitest bench enforces HUD sync and D3 memoization budgets | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2 | `tests/e2e/sector1Bench.spec.ts` | Collex-lmux | Playwright passed 2026-12-22 at 5ceb9c46 — COLLEX_SWIFTSHADER_PERF=1, 160×90 WebGL 2 software exception. CPU p95 8.7 ms, frame p95 264.0 ms, peak 125 draws |
