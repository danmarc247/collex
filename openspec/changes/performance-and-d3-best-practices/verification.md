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
| Pointer move and frame ticks invoke zero getBoundingClientRect calls | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Canvas resize updates cached pointer and viewport bounds | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| High-frequency sparkline redraws allocate zero new SVG elements | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Hub and combat scenes stay at or below 300 draw calls | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Spawning 30 enemies scales draw calls sub-linearly via instancing | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Steady-state render sync allocates zero Three math objects or output arrays | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Combat hit bursts reuse pooled particle systems without allocation | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Point light count in scene stays constant during combat flashes | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Sustained over-budget frames step resolution scale down smoothly | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Adaptive scale changes keep RenderPipeline node graph compiled | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Vitest bench enforces HUD sync and D3 memoization budgets | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
| Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2 | Planned check in `tests/unit/hud/d3AdapterHygiene.test.ts` | Collex-lmux | Pending implementation |
