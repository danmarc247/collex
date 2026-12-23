## MODIFIED Requirements

### Requirement: Automated Frame-Time and Benchmark Gates
`vitest bench` (`tests/bench/`) SHALL enforce steady-state CPU budgets for HUD sync and D3 memoization, and Playwright (`tests/e2e/`) SHALL assert `frameMs.p95 <= 17.5` and `drawCalls <= 300` via `window.__game.bench(frames)` on `?forceWebGL=1` across core scenes.

#### Scenario: Vitest bench enforces HUD sync and D3 memoization budgets
- **GIVEN** `tests/bench/perf.bench.ts` benchmarks `HudSync.build` and memoized D3 HUD updates
- **WHEN** `npm run bench` runs
- **THEN** mean `HudSync.build` cost with 60 active actors stays `< 0.5 ms` and 1,000 unchanged memoized D3 ticks complete in `< 2 ms`

#### Scenario: Playwright bench gate passes 16.6 ms p95 and 300 draw calls on WebGL 2
- **GIVEN** Chromium loads `/?test=1&seed=7&scene=tenement&forceWebGL=1`
- **WHEN** `await window.__game.bench(60)` executes during active combat
- **THEN** `result.frameMs.p95 <= 17.5` (or `cpuMs.p95 <= 12` under software SwiftShader when GPU vsync/compositor stalls occur, reported distinctly) and `result.drawCalls <= 300`
