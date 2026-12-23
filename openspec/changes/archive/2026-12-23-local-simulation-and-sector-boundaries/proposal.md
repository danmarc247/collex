## Why

Hub actions currently advance the world outside the game loop. Presentation reads mutable ECS storage, and adding a playable sector requires changing common travel code. These dependencies make deterministic campaign testing and independent sector changes difficult.

## What Changes

Route local execution through one transport, separate player input from privileged commands and project typed world and HUD snapshots. Consolidate sector metadata and lifecycle operations, isolate legacy save conversion and measure production loading. Add architecture checks and full campaign and synthetic sector regression coverage.

## Capabilities

### New Capabilities

- `local-simulation-session` covers command ownership, tick order, observations and headless replay.
- `sector-module-lifecycle` covers registration, travel, persistence, isolation and loading.

### Modified Capabilities

Existing gameplay, save compatibility and five-sector loading requirements remain in force.

## Impact

Changes shared types, simulation, game orchestration, presentation, engine manifests, architecture checks and tests. No network transport, server, accounts, multiplayer, new packages, assets or playable sectors. Sector VI exists only as a test fixture.
