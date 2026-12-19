## 1. Selection

- [ ] 1.1 Read how sector tilesets map to installments (`src/game/view/level/tilesets.ts`) and write the progress value that sets the hub installment into `design.md`
- [ ] 1.2 `buildHub(seed, depth)` picks a hub definition by `|depth| mod 5`; `buildLevel('hub', …)` passes depth through
- [ ] 1.3 The hub load in `src/sim/systems/flow.ts` passes the installment reached

## 2. Maps

- [ ] 2.1 `src/sim/level/hubs/` with a hub definition type (map, rooms, links, lights, floor surfaces, palette) and `index.ts` in installment order
- [ ] 2.2 Author `projection_sanctuary` (ref-15, ref-16)
- [ ] 2.3 Author `hub_foundry`
- [ ] 2.4 Author `hub_gallery`
- [ ] 2.5 Author `hub_bleach`
- [ ] 2.6 Author `hub_collapse`
- [ ] 2.7 Remove the breakroom `HUB_MAP` and the hard-coded dock surface rule

## 3. Tests

- [ ] 3.1 `tests/unit/level/hubs.test.ts`: every scenario of the `hub-maps` spec, run for all five hubs
- [ ] 3.2 `tests/unit/level/level.test.ts`: existing hub cases run for all five; drop the "more than half the lights are tubes" case
- [ ] 3.3 Regenerate `tests/golden/levels.json` with one hash per hub and update the hub e2e screenshot, with the reason in the commit

## 4. Review

- [ ] 4.1 Look at each hub on WebGPU with its tileset (top and low camera) and fix what reads badly
- [ ] 4.2 Owner signs off each hub's layout and look
