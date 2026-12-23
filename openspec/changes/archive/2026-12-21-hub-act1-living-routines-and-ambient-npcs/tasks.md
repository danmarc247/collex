# Tasks: Hub Sector 1 Living Routines and Ambient NPCs

- [x] 1.1 Implement pure-sim waypoint navigation and Sutra behavior tree state machine for named hub triad NPCs in `src/sim`.
- [x] 1.2 Implement proximity check and face rotation logic for named triad NPCs when K-04 enters within 3.5 meters.
- [x] 1.3 Add 3 ambient non-vendor Outpost crew members with shift-dependent idle and patrol cycles.
- [x] 1.4 Integrate `tracery-grammar` and Ink hooks for proximity-triggered diegetic hub barks with cooldown gates.
- [x] 1.5 Enforce hard sci-fi tone constraints (`kband == 0` zero film-set terms, deadpan slips at higher `know()`).
- [x] 2.1 Wire ECS NPC simulation state to renderer `Object3D` synchronization in Outpost-04 (`projection_sanctuary`).
- [x] 2.2 Wire bark dispatch events to `WorldTextLayer` rendering pipeline.
- [x] 3.1 Write unit tests verifying deterministic NPC routine stepping and proximity pause behavior.
- [x] 3.2 Write integration tests confirming `kband == 0` tone compliance and `WorldTextLayer` bark emission.
