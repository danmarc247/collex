## 1. Selection

- [x] 1.1 Read how sector tilesets map to sectors (`src/game/view/level/tilesets.ts`) and write the progress value that sets the hub sector into `design.md`
- [x] 1.2 `buildHub(seed, depth)` picks a hub definition by `|depth| mod 5`; `buildLevel('hub', …)` passes depth through
- [x] 1.3 The hub load in `src/sim/systems/flow.ts` passes the sector reached

- [x] 1.4 A game that starts in the hub (new game, loaded save, test boot) uses the sector the restored run has reached; `createSim` honoured it only on travel before
- [x] 1.5 Boot URL `depth=<n>` sets the start depth (stacks floor, hub sector) so each hub can be reviewed

## 2. Maps

- [x] 2.1 `src/sim/level/hubs/` with a hub definition type (map, rooms, links, lights, floor surfaces, palette) and `index.ts` in sector order
- [x] 2.2 Author `projection_sanctuary` (ref-15, ref-16)
- [x] 2.3 Author `hub_foundry`
- [x] 2.4 Author `hub_gallery`
- [x] 2.5 Author `hub_bleach`
- [x] 2.6 Author `hub_collapse`
- [x] 2.7 Remove the breakroom `HUB_MAP` and the hard-coded dock surface rule

## 3. Tests

- [x] 3.1 `tests/unit/level/hubs.test.ts`: every scenario of the `hub-maps` spec, run for all five hubs
- [x] 3.2 `tests/unit/level/level.test.ts`: existing hub cases run for all five; drop the "more than half the lights are tubes" case
- [x] 3.3 One golden hash per hub in `tests/golden/levels.json` (`hub`, `hub/1` to `hub/4`); the hub e2e screenshot needed no update
- [x] 3.4 The place banner names each hub by its own label and shows no depth line in a hub (found in review 4.1)

## 4. Review

- [x] 4.1 Look at each hub on WebGPU with its tileset (top and low camera) and fix what reads badly (banner name fixed; low-camera captures in `review/2026-12-19/hubs-low/`; floor brightness left to the floor material work)
- [x] 4.2 Owner signs off each hub's layout and look (owner approved current visuals 2026-12-22, Collex-qy1a)
