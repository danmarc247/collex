## 1. Wire the existing modules

- [ ] 1.1 Failing unit test in `tests/unit/sim/npcPerception.test.ts`: loading the hub creates three `Npc` traits with the callsigns of `HUB_NPC_ROLES`, and `snapshot()` lists them
- [ ] 1.2 `src/sim/traits.ts` (`Npc`), `src/sim/systems/npcs.ts`, `src/sim/step.ts`: step `HubNpcSim` and `FieldEncountersSim` once per step after the player, write the trait; extend `tests/unit/sim/determinism.test.ts` with a hub run of 600 steps

## 2. Perception (tests first)

- [ ] 2.1 Failing tests for every scenario of `specs/npc-perception/spec.md` (cone edges, wall, close sense, gain table, decay, hearing table, thresholds)
- [ ] 2.2 `src/sim/npc/perception.ts`: pure `seeStep`, `hearEvent`, `awarenessState`; sight uses `lineOfSight` of `src/sim/nav.ts`; no `three`, no DOM
- [ ] 2.3 Gate `fieldEncounters.ts` patience and `hubNpcs.ts` notice by perception; keep every act1 test green

## 3. Routines (tests first)

- [ ] 3.1 Failing tests for `specs/npc-routines/spec.md`: schedule lookup at fixed ticks, vendor rule, route walkability on every hub grid, same hash twice
- [ ] 3.2 `src/sim/npc/routines.ts` and the route data in `src/sim/level/hubs/`; ambient crew from the seed
- [ ] 3.3 Step budget test: 3 operators and 4 crew under 0.3 ms per step

## 4. View and review

- [ ] 4.1 `src/game/view/actors/roles.ts` and `cast.ts`: place, turn and animate the hub characters from the `Npc` trait (idle, walk, brace clips of the existing rig)
- [ ] 4.2 Browser test `tests/browser/npcs.browser.test.ts` at `/?test=1&seed=7&scene=hub&forceWebGL=1`: operators at their anchors at tick 0, one of them away at tick 9500
- [ ] 4.3 Record a clip of an operator noticing the player, a shot in the hub and a routine walk; owner signs off
