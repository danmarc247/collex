# sector1-polish-combat-feel-and-feedback Proposal

## Problem Statement
Act I / Sector 01 combat currently lacks comprehensive cross-channel feedback responsiveness, deterministic hitstop and camera trauma integration, high-performance world-space combat telemetry (`WorldTextLayer`), and high-contrast readable telegraphs with persistent permanent floor decals that respect GPU memory budgets.

## Proposed Solution
Introduce robust, modular systems fulfilling the sector1-combat-feel specification:
1. Two-Channel Action Response enforcing <= 2 frame feedback across animation, foley, pooled particles, camera impulse, and HUD chips.
2. Deterministic event hit-stop (two 60 Hz steps on a critical hit) and critically damped camera trauma with `reducedMotion` compliance.
3. Toggleable Troika World-Space Combat Telemetry (`WorldTextLayer`) with zero per-frame allocation pooling for damage numbers, criticals, ailment procs (`BURN`, `SHOCK`, `POISON`), and `STAGGER BREAK` banners.
4. High-contrast floor telegraph shapes (>= 30 steps) and persistent permanent slurry/paint floor decals spanning the entire Sector 01 run within draw-call limits.
