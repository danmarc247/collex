## Why

Bead Collex-4yv asks for a trial of `yuka-kit` for encounters, perception and NPC routines. Reading the code first changed the question:

- `src/sim/npc/hubNpcs.ts`, `fieldEncounters.ts` and `shiftIntro.ts` (change `act1-hub-and-corroded-noir`) are pure and tested, but **no file in `src/` imports them**: only their own tests do. The three operators, the call-boxes and the sump mechanic do not exist in the running game.
- Their senses are a single distance check (`noticeRadius` 4.5 m, patience at 3.5 m), with no facing, no walls and no sound. Operators turn to the player through a wall.
- Nobody walks anywhere. `act1-hub-and-corroded-noir` and `hub-maps` leave "NPCs walking in the hub" out of scope.
- `enemy-tactics-live` states "hub NPCs ... encounter spawning" as out of scope, so perception for non-hostile characters is specced nowhere.

`yuka-kit@1.3.0` is not installed, has one author and 0 stars, and its published source map mentions `Math.random` (bead note). `yuka` itself calls `Math.random` for entity ids (`MathUtils.generateUUID`); the existing adapters already work round that. AGENTS.md rule 6 allows a new package only when a feature needs it, and rule 4 forbids `Math.random` in `src/sim`. This change therefore builds perception and routines on the packages already in the project (`yuka`, `@yantra-core/sutra`, `kompute`, `pure-rand` through `src/sim/rng.ts`) and records the decision not to add `yuka-kit` in `design.md`.

Not repeated here: the three operator states and barks of `hubNpcs.ts`, the call-box and sump states of `fieldEncounters.ts`, the Shift Cycle intro and the Ink triad (all `act1-hub-and-corroded-noir`); hostile enemy intents and steering (`enemy-tactics-live`).

## What Changes

- Wire the three existing NPC modules into the sim step so they exist in the game (a trait and a system, stepped after the player, before enemies).
- Perception for non-hostile NPCs: a sight cone with a range, a close-sense radius, line of sight over the hex grid, hearing by event with a radius per event, and an awareness meter with three thresholds.
- Reactions: operators turn, greet or brace by threshold; bystanders cower after loud events.
- Routines: a 6-minute shift clock derived from the sim tick, a schedule per operator, walks on authored waypoint routes in the hub, and a rule that vendors are never away while the player needs them.
- A small ambient crew in each hub (up to 4 bystanders) following the same rules.
- Perception gates the existing encounters (the sump mechanic must see the player; a gunshot resets its patience).

## Capabilities

### New Capabilities
- `npc-perception`: sight, hearing, awareness meter, reactions, wiring into the step.
- `npc-routines`: shift clock, schedules, routes, vendor availability, ambient crew, determinism.

### Modified Capabilities

None in `openspec/specs/`. The act1 requirement "Corroded Noir Field Encounters" is refined, not replaced (see `npc-perception`).

## Impact

- Code: `src/sim/npc/perception.ts`, `src/sim/npc/routines.ts` (new), `src/sim/systems/npcs.ts` (new), `src/sim/traits.ts` (`Npc`), `src/sim/step.ts`, `src/sim/level/hubs/` (route data per hub), `src/game/view/actors/roles.ts` and `cast.ts` (draw NPC positions and yaw).
- Tests: `tests/unit/sim/npcPerception.test.ts`, `tests/unit/sim/npcRoutines.test.ts`, `tests/unit/sim/determinism.test.ts` (hash with NPCs), `tests/browser/npcs.browser.test.ts`.
- No new package. Step budget: all NPC work under 0.3 ms per step (`GAME.md`: whole step under 4 ms).
- Look and feel change (people moving in the hub): owner sign-off.
