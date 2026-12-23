# Design: Hub Sector 1 Bounty Board and Sector Intel

## Overview
This change introduces the Sector 01 Dispatch & Bounty Terminal in Outpost-04, integrating deterministic bounty simulation, threat dossiers, and saved checkpoint selection. Sector 01 travel remains at the gate.

## Affected Modules & Systems
- **Simulation**: `src/sim/systems/hubBounties.ts` (pure deterministic logic, shift bounties, seeded by run count).
- **Engine / UI**: `src/game/hud/HubBountiesOverlay.ts`, managed via `overlayMachine`, styled with `>= 12px` typography floor and GSAP animations.
- **Save State**: `src/sim/schemas/save.ts` or equivalent state schema updates for active bounties and unlocked checkpoints.

## Skills Applied
- `game-systems`
- `ui-input-accessibility`
- `threejs-webgpu-tsl`

Refer to `AGENTS.md` for binding rules on pure simulation, ECS state management, and Three.js standards.
