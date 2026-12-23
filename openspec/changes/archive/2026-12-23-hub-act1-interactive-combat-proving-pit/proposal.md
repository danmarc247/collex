# Proposal: Ballistics & Calibration Proving Bay

Add an interactive **Ballistics & Calibration Proving Bay** inside Outpost-04 (`projection_sanctuary`) so players can test weapons, 1-2-3-4 active skills, dodge-cancels, and ailment combos safely in the hub.

## Out of Scope
- Multiplayer synchronization of the proving bay console (single-player local simulation only).
- Permanent stat tracking outside the current session run.
- Custom target creator UI (only 3 presets: `single_standin`, `three_pack_cluster`, `armored_elite`).

## Package Changes & New Dependencies
- No new packages added (uses existing `three/webgpu`, `three/tsl`, `koota`, and existing ECS combat/telemetry systems).
