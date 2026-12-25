# Verification Matrix: performance-stress-room-and-polish

| Scenario | Verification Target | Bead | Status |
|---|---|---|---|
| Static guard proves zero outbound telemetry | `tests/unit/security/noTelemetry.test.ts` | Collex-3s5v.1 | verified (run 2026-12-25, npm test 3/3 pass) |
| Combat, progression, economy, and save exploits are blocked | `tests/unit/sim/combatProgressionExploits.test.ts`, `tests/unit/sim/economySaveExploits.test.ts` | Collex-3s5v.2 | verified (run 2026-12-25, npm test 29/29 pass) |
| Arrival burst rolls distinct brief effects and decays cleanly | `tests/unit/hud/entryGlitchBurst.test.ts`, `tests/unit/hud/orbitalTransitionOverlay.test.ts` | Collex-3s5v.3 | verified (run 2026-12-25, npm test pass) |
| Simulation step, route fill, and crowd combat stay inside 60 FPS budgets | `tests/bench/route.bench.ts`, `tests/bench/crowdCombat.bench.ts`, `tests/unit/perf/simPerfParity.test.ts` | Collex-3s5v.4 | verified (run 2026-12-25, npm run bench 9/9 pass, npm test pass) |
| Wall ceiling caps, TSL shaders, crowd rigs, and first-zone loading uphold Three.js r188 best practices | `tests/unit/view/perfRendererGuards.test.ts`, `tests/browser/fightDraws.browser.test.ts`, `tests/browser/worldText.browser.test.ts`, `tests/browser/viewAllocations.browser.test.ts` | Collex-3s5v.5, Collex-3s5v.7 | verified (run 2026-12-25, npm test 19/19 + npm run test:browser pass) |
| Progressive wave ramp tracks enemy pressure and 60 FPS ceiling | `tests/unit/hud/stressBenchTab.test.ts` | Collex-3s5v.8 | verified (run 2026-12-25, npm test 11/11 pass) |
| Dialogue compilation, voice differentiation, and hand-authored hub/HUD polish pass all checks | `tests/unit/story/compile.test.ts`, `tests/unit/story/playerWording.test.ts`, `tests/unit/hud/conversation.test.ts`, `tests/unit/audio/dialogueVoice.test.ts` | Collex-3s5v.9 | verified (run 2026-12-25, npm test + npm run e2e pass) |
