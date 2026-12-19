# Tasks

- [ ] 1.1 Implement Two-Channel Action Response dispatcher enforcing <= 2 frame feedback across animation, foley, pooled particles, camera impulse, and HUD chips.
- [ ] 1.2 Implement deterministic melee/crit hitstop (2-4 render frames) preserving fixed-step simulation determinism.
- [ ] 1.3 Implement critically damped camera trauma smoothing (0.08–0.2 s) with full `reducedMotion` bypass compliance.
- [ ] 1.4 Build World-Space Combat Telemetry (`WorldTextLayer`) with zero per-frame allocation object pooling.
- [ ] 1.5 Implement crisp floating damage numbers, critical callouts, and ailment procs (`BURN`, `SHOCK`, `POISON`) in `WorldTextLayer`.
- [ ] 1.6 Implement `STAGGER BREAK` world banners and telemetry toggle integration in player options.
- [ ] 1.7 Implement high-contrast floor telegraph shapes (>= 30 steps) for enemy and boss ranged/heavy wind-ups.
- [ ] 1.8 Implement persistent slurry and paint floor decals spanning the entire Sector 01 run within draw-call budgets.
- [ ] 1.9 Write comprehensive unit tests for two-channel feedback timing and hitstop frame counts.
- [ ] 1.10 Write unit tests for `WorldTextLayer` object pooling zero-allocation invariant and telemetry toggles.
- [ ] 1.11 Write browser integration tests verifying floor telegraph vertex counts (>= 30 steps) and reduced-motion camera trauma bypass.
- [ ] 1.12 Perform end-to-end verification and run strict OpenSpec validation checks.
