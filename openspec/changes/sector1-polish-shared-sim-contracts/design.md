# Design: Sector 01 Polish Shared Simulation Contracts

## Architecture & Determinism

- `src/sim/` contains pure logic with zero dependencies on `three` or DOM.
- Fixed-step execution (`1/60 s`) processes traits and systems in a strict deterministic order in `src/sim/step.ts`.
- Events are collected in a deterministic log per step without relying on `Math.random()`, `Date.now()`, or frame deltas.

## ECS Traits & Actions

- `Ailments`: tracks active status effects (burn, corrosion, overload, stun) with timer ticks and proc counters.
- `SkillLoadout`: manages active skill slots (`skill1`–`skill4`) and granted skills.
- `PassiveSkills`: manages unlocked and active passive nodes.
- `HubServices`: manages stash, loadouts, bounties, and proving ground telemetry.

## Backward Compatibility

- `src/sim/save.ts` uses robust Zod schemas with fallback defaults for all newly introduced fields (`locked`, `grantedSkills`, `stash`, `loadouts`, `weaponRack`, `hubBounties`, `telemetryWall`).
