## Decision: yuka-kit or the existing packages

| | Add `yuka-kit` | Build on `yuka`, Sutra, kompute (proposed) |
|---|---|---|
| New dependency | yes, one author, 0 stars, peers match | none |
| Determinism | source map mentions `Math.random`; must audit every call path | we control the one place that draws numbers (`src/sim/rng.ts`) |
| Rule 6 | needs a justified feature | satisfied |
| Work | bridge to Koota, learn GOAP | about 300 lines for the meter, cone and schedule |

Proposed: no `yuka-kit`. Revisit only if a later feature needs GOAP planning that Sutra rules cannot express. If the owner wants the trial anyway, it must start with a test that runs 10,000 steps under a stubbed `Math.random` that throws.

## Decision: where NPC state lives

AGENTS.md rule 3 puts game state in the ECS world. The act1 modules keep their own objects (`HubNpcSim`, `FieldEncountersSim`). This change keeps those objects (they hold Yuka and Sutra instances that do not serialise) but stores one `Npc` trait per character in the world (id, x, z, yaw, state, awareness, route cursor), written by the system after each step of the object. The view reads only the trait. The objects are rebuilt from `seed` and `tick` on level load, so nothing needs saving.

## Perception numbers

| Sense | Value | Why |
|---|---|---|
| Sight range | 9 m | the hub operators stand 8 to 14 m apart; a console worker should notice a person coming across the room, not the whole hub |
| Sight cone | 110 degrees total | a person at a desk, not a guard |
| Close sense | 1.5 m, any direction | somebody standing at your shoulder is noticed |
| Hearing | by event, see table in the spec | loud things carry, walls halve it |

## Shift clock

One shift is 21,600 steps (6 minutes). It starts at tick 0 of the level and repeats. A hub visit is usually 3 to 10 minutes, so a visitor sees every routine of a short schedule at least once, and nothing waits for real time of day.
