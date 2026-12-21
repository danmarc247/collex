# Proposal: Missing Core Test Coverage & Spec Traceability Hygiene

## Why

The audit uncovered specific gaps in test coverage and OpenSpec traceability hygiene:
1. **Untested core modules:** `src/sim/systems/projectiles.ts`, `src/sim/debugSandbox.ts`, `src/engine/audio/musicPlayer.ts`, `src/sim/level/hubs/hub_bleach.ts`, `src/sim/level/hubs/hub_collapse.ts`, and `sector4Adapter`/`sector5Adapter` have 0 dedicated unit tests.
2. **Traceability regressions:** `node scripts/spec-trace-check.ts --all --baseline` currently reports **26 new regressions** above baseline, and 6 completed OpenSpec changes (`sector01-e2e-regression-sweep`, `autoplay-bot-chunk-split-and-multi-sector`, `content-isolation-hardening`, `sector2-enemies-and-bosses`, `sector2-hub-and-foundry-zones`, `autoplay-bot-playthrough-suite`) are ready to archive.

## What Changes

1. Add dedicated unit tests for `projectiles.ts` (`tests/unit/sim/projectiles.test.ts`), `debugSandbox.ts` (`tests/unit/sim/debugSandbox.test.ts`), `musicPlayer.ts` (`tests/unit/audio/musicPlayer.test.ts`), and Sector 4/5 hubs & adapters (`tests/unit/level/hubs45.test.ts`).
2. Archive the 6 newly completed OpenSpec changes and resolve all 26 `spec-trace-check.ts --all --baseline` regressions so baseline gating exits 0 with `newRegressions: []`.
