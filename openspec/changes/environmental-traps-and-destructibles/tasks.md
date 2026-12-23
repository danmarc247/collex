# Tasks: Environmental Traps and Destructibles

## 1. Simulation Hazards & Destructibles (`src/sim/`)
- [ ] 1.1 Implement explosive slag canister entity, detonation AoE, and chain-reaction ignition in `src/sim/systems/hazards.ts`.
- [ ] 1.2 Implement live coolant conduit rupture and freezing vapor field in `src/sim/systems/hazards.ts`.
- [ ] 1.3 Implement intermittent steam pressure valve venting and line-of-sight raycasts in `src/sim/systems/hazards.ts`.
- [ ] 1.4 Implement tripwire arc beacons, shock application, and chained lightning arcs in `src/sim/systems/hazards.ts`.
- [ ] 1.5 Implement breakable industrial cover crates, tiered HP, and bullet penetration mechanics in `src/sim/systems/destructibles.ts`.

## 2. Renderer Views & FX (`src/game/view/`)
- [x] 2.1 Render slag canisters and chain-reaction explosion particles in `src/game/view/hazards/slagCanisterView.ts`.
- [x] 2.2 Render coolant vapor mist fields and steam jets using TSL materials in `src/game/view/hazards/coolantSteamView.ts`.
- [x] 2.3 Render arc beacon tripwire laser beams and lightning discharge lines in `src/game/view/hazards/arcBeaconView.ts`.
- [ ] 2.4 Render industrial cover crates and dynamic fragmentation mesh dispersal in `src/game/view/destructibles/coverCrateView.ts`.

## 3. Tests & Verification
- [x] 3.1 Unit test `tests/unit/sim/hazards.test.ts` for slag chain reactions, coolant slow fields, steam intervals, and arc beacon chains.
- [x] 3.2 Unit test `tests/unit/sim/destructibles.test.ts` for cover HP depletion, fragmentation, and bullet penetration.
- [ ] 3.3 Run `npm run verify` and capture screenshots for owner review.
