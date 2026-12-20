# Verification: Dynamic Enemy Level Variance and Overlay Nameplates

- S-01: Planned unit test (`tests/unit/enemy-level-scaling.test.ts`) verifying pure deterministic level variance without `Math.random()`, role weighting, and clamping.
- S-02: Planned unit test (`tests/unit/enemy-scaling-stats.test.ts`) verifying coherent HP, damage, and reward scaling.
- S-03: Planned browser integration test (`tests/browser/nameplate-level-indicators.test.ts`) validating compact level badges and threat coloring.
- S-04: Planned browser integration test (`tests/browser/player-level-badge.test.ts`) verifying K-04 bottom-left level indicator rendering.
- S-05: Planned browser integration test (`tests/browser/nameplate-toggle-settings.test.ts`) verifying settings persistence and nameplate toggle.
- S-06: Planned browser integration test (`tests/browser/nameplate-anti-chaos.test.ts`) verifying <= 12 nameplate cap, priority sorting, and AABB de-overlap.
