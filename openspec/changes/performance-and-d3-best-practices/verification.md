# Verification Traceability: performance-and-d3-best-practices

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit & bench suites: `d3Hygiene.test.ts`, `perf.bench.ts`
- Browser & E2E suites: `perfHygiene.browser.test.ts`, `perf.spec.ts`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| D3 visualizations use narrow adapter and keyed join without DOM rebuild | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Combo steps and item cards preserve DOM node identity across updates | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Unchanged HUD store ticks trigger zero stat-viz redraws | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Previewing or equipping an item updates only affected visualizations | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Closing inventory or switching to GEAR tab cancels character RAF ticker | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Hidden document visibility suspends HUD animation tickers | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Pointer move and frame ticks invoke zero getBoundingClientRect calls | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Canvas resize updates cached pointer and viewport bounds | Planned browser test (perfHygiene) | TBD | Pending implementation |
| High-frequency sparkline redraws allocate zero new SVG elements | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Hub and combat scenes stay at or below 300 draw calls | Planned browser test (perfE2e) | TBD | Pending implementation |
| Spawning 30 enemies scales draw calls sub-linearly via instancing | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Steady-state render sync allocates zero Three math objects or output arrays | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Combat hit bursts reuse pooled particle systems without allocation | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Point light count in scene stays constant during combat flashes | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Sustained over-budget frames step resolution scale down smoothly | Planned unit test (d3Hygiene) | TBD | Pending implementation |
| Adaptive scale changes keep RenderPipeline node graph compiled | Planned browser test (perfHygiene) | TBD | Pending implementation |
| Vitest bench enforces HUD sync and D3 memoization budgets | Planned unit test (perfBench) | TBD | Pending implementation |
| Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2 | Planned browser test (perfE2e) | TBD | Pending implementation |
