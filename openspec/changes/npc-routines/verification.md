# Verification for npc-routines

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub has its operators | `tests/unit/sim/npcPerception.test.ts`, `tests/e2e/npc-routines.spec.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Seed 7 loaded all three operator IDs and their station coordinates into ECS and the browser snapshot |
| Same seed, same hash | `tests/unit/sim/determinism.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Two 600-step hub replays of the same inputs produced identical snapshot hashes |
| Corroded Noir | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Loading tenement replaced hub characters with the field actors including the idle intercom_corroded_01 |
| In the cone | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — A target five metres ahead of a +z observer was visible |
| Behind the NPC | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The same target five metres behind the observer was unseen |
| Close sense | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Close sense detected the target 1.2 metres behind the observer |
| Cone edge | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Both cone edges admitted 54 degrees and excluded 56 degrees |
| Wall | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Changing an intermediate floor hex to a wall occluded a target four metres ahead |
| Worked example, near | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — At two and three metres the meter reached 1 on step 20 |
| Worked example, far | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — At eight metres the meter reached 0.5 on step 45 |
| Decay | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Lost sight reduced full awareness to 0.5 at step 60 and zero at step 120 |
| Curious turn | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — At 0.35 the operator began turning, reaching within ten degrees of the perpendicular player by step 60 |
| Alert greets | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The operator reached greet_ready on the fourteenth close-range step |
| No flicker | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Alert held across 0.71, 0.66, 0.72 and 0.55 and dropped at 0.549 |
| Shot across the hub | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — An open 18 m shot set awareness to 0.5 and the heard yaw to pi/2. A live shot turned the operator and interrupted its bark |
| Shot behind a wall | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — With a wall the 18 m shot was inaudible while a shot at 11 m was heard |
| Explosion | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The explosion at 35 m was heard only in the open and one at 20 m penetrated the wall |
| Cower length | `tests/unit/sim/npcPerception.test.ts`, `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — A courier remained at its waypoint for 120 steps despite another explosion at step 30 and resumed its loop |
| Far explosion | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — At 20 metres the explosion raised awareness to 0.5 without starting cower |
| Behind the mechanic | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The mechanic remained guarded with zero patience after 200 rear steps at 3.2 m |
| Seen and patient | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — A visible player at 3.2 m unlocked trusted trade after 180 uninterrupted steps |
| Gunshot far away | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The shot at 15 m reset step 100 to zero and the mechanic needed 180 more visible steps |
| Static check | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Source checks covered perception, routines, hub operators and field encounters for clocks, global randomness and renderer imports |
| Throwing random | `tests/unit/sim/determinism.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Both 600-step runs completed with a throwing random stub installed throughout stepping |
| Wrap | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Shift step 22800 wrapped to 1200 and block lookup restarted at 21600 |
| Rebuild | `tests/unit/sim/npcPerception.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — After a field visit the hub tick restarted at zero with the original seed 7 snapshot |
| At tick 0 | `tests/unit/sim/npcPerception.test.ts`, `tests/e2e/npc-routines.spec.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — All three operators started idle at their own console in the production hub |
| Quartermaster walks | `tests/unit/sim/npcRoutines.test.ts`, `tests/e2e/npc-routines.spec.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The quartermaster was five metres along the crates route at 9500 in simulation and the production browser snapshot |
| Break | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — At step 18500 the quartermaster was at the authored rest point without a bark |
| Duration of a 4 m leg | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — A four-metre leg took exactly 172 steps with no turn above 0.1 radians per step |
| Routes are walkable | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — All five hubs passed walkableLine for operator legs, returns and every seeded crew loop |
| Player near | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Five metres from the stall prevented departure. After clearing the panel the walk started on distant step 60 |
| Player returns | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The returning player triggered immediate movement and the operator covered five metres home within 215 steps |
| Panel open | `tests/unit/sim/npcRoutines.test.ts`, `tests/e2e/npc-routines.spec.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — With the operator still away, the production station panel opened and the stim purchase reduced scrip. The unit test also verified stock item delivery |
| Count by seed | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — Seeds 3, 4 and 5 produced two, three and four noncombat crew respectively |
| Loop | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The courier restarted at the first waypoint within 0.3 m with each step bounded by 1.4/60 m |
| No collision | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The same movement inputs produced identical positions across a cowering crew member and a clear control path |
| Benchmark | `tests/unit/sim/npcRoutines.test.ts` | Collex-2dt | PASS 2026-12-22 at 700626da — The median over 3600 NPC updates with three operators and four crew was below 0.3 ms |
