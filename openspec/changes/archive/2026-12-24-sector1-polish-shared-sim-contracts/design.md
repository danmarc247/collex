# Design: Sector 01 Polish Shared Simulation Contracts

## Architecture & Determinism

- `src/sim/` contains pure logic with zero dependencies on `three` or DOM.
- Fixed-step execution (`1/60 s`) processes traits and systems in a strict deterministic order in `src/sim/step.ts`.
- Events are collected in a deterministic log per step without relying on `Math.random()`, `Date.now()`, or frame deltas.

## State and events (decided 24 December 2026)

- The first plan asked for four ECS traits (`Ailments`, `SkillLoadout`, `PassiveSkills`, `HubServices`). The game keeps this state in one record per world inside the module that owns the rule: `systems/ailments.ts`, `systems/skills/`, `systems/survivalPassives/` and `hubStorage.ts`. Only one player exists, so a trait on an entity would add a second place to look and nothing else. The traits are dropped.
- Events are declared next to the code that emits them and joined in `src/sim/events.ts`. `ailmentProc` is dropped: `ailmentApply` says the same. A further event is added only when something consumes it.
- The command for the training targets is `proving_mode`, not `select_proving_mode`.

## Backward Compatibility

- `src/sim/save.ts` uses robust Zod schemas with fallback defaults for all newly introduced fields (`locked`, `grantedSkills`, `stash`, `loadouts`, `weaponRack`, `hubBounties`, `telemetryWall`).
