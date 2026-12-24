# Design: Hub Sector 1 Reactive Progression and World State

## Applicable Skills & Systems
- **Skills**: `game-systems`, `ui-input-accessibility`, `threejs-webgpu-tsl`
- **Systems Affected**:
  - `src/sim/npc/shiftIntro.ts`: Wire arrival lift, briefing, gear draw, gate deploy into hub flow with `?test=1` skip.
  - `src/sim/ecs/` or hub store: Operator debrief trackers for Pell, Solis, Kroll unread dialogue.
  - Telemetry & Trophy Wall: UI/HUD rendering wing clear status, rare enemy counts, capstone boss defeat plaque, fastest extraction ticks.

## Architecture & Determinism
- Hub reactivity metrics (`deaths`, `runs`, `know()`, wing clears, boss flags) are stored in the ECS world state and persisted via `save.ts`.
- Diegetic markers (`!`, objective beacons) are updated during simulation fixed steps and projected onto screen coordinates via the engine renderer.
