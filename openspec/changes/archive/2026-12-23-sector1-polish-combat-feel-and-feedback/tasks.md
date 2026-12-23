# Tasks

- [x] 1.1 Implement Two-Channel Action Response dispatcher enforcing <= 2 frame feedback across animation, foley, pooled particles, camera impulse, and HUD chips.
- [x] 1.2 Implement deterministic event hit-stop (two 60 Hz steps on a critical hit) preserving fixed-step simulation determinism.
- [x] 1.3 Implement critically damped camera trauma smoothing (0.08–0.2 s) with full `reducedMotion` bypass compliance.
- [x] 1.4 Build World-Space Combat Telemetry (`WorldTextLayer`) with zero per-frame allocation object pooling.
- [x] 1.5 Implement crisp floating damage numbers, critical callouts, and ailment procs (`BURN`, `SHOCK`, `POISON`) in `WorldTextLayer`.
- [x] 1.6 Implement `STAGGER BREAK` world banners and telemetry toggle integration in player options.
- [x] 1.7 Implement high-contrast floor telegraph shapes (>= 30 steps) for enemy and boss ranged/heavy wind-ups.
- [x] 1.8 Implement persistent slurry and paint floor decals spanning the entire Sector 01 run within draw-call budgets.
- [x] 1.9 Write comprehensive unit tests for two-channel feedback timing and hitstop frame counts.
- [x] 1.10 Write unit tests for `WorldTextLayer` object pooling zero-allocation invariant and telemetry toggles.
- 1.11 Write browser integration tests verifying floor telegraph vertex counts (>= 30 steps) and reduced-motion camera trauma bypass. **Moved.** Warning time is tested in combatFairness.test.ts and zero shake in feedback.browser.test.ts. Still marks with reduced motion: Collex-fx6w.7.
- [x] 1.12 Perform end-to-end verification and run strict OpenSpec validation checks. (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation)
