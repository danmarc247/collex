# Tasks: Environmental Traps

## 1. Simulation (`src/sim/systems/traps/`)
- [x] 1.1 Explosive slag canister: detonation, area damage and chain reaction
- [x] 1.2 Coolant conduit: rupture and freezing pool
- [x] 1.3 Steam valve: venting on a fixed cadence along its line of sight
- [x] 1.4 Tripwire arc beacon: shock and chained lightning

## 2. View (`src/game/view/level/`)
- [x] 2.1 Draw slag canisters and their explosions
- [x] 2.2 Draw coolant pools and steam jets
- [x] 2.3 Draw tripwires and discharge arcs

## 3. Tests
- [x] 3.1 `tests/unit/sim/trapsAndDestructibles.test.ts` for the four hazards
- [x] 3.2 `tests/unit/sim/traps-sector2-wiring.test.ts` for the levels that have hazards
