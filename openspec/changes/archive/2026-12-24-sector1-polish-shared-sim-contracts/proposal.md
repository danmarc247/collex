# Proposal: Sector 01 Polish Shared Simulation Contracts

Define exact, deterministic shared simulation contracts (`src/sim/`) required to integrate all Sector I Hub and Sector 01 systems without merge conflicts or layer violations.

## What Changes

- **State per world**: ailments, skill slots, passives and hub services each keep their state in their own module, one record per simulation world, cleared of temporary effects on hub return and respawn.
- **Unified Action & Command Contracts (`src/sim/actions.ts`)**: Implement `skill1` through `skill4` intents, `assign_skill`, `swap_skill_slots`, `toggle_lock`, `stash_deposit`, `stash_withdraw`, `loadout_save`, `loadout_apply`, `quick_prep`, `proving_mode`, and `apply_ailment`.
- **Typed events**: `ailmentBuildup`, `ailmentApply`, `ailmentTick`, `ailmentExpire`, `ailmentCleanse`, `skillCast`, `skillHit`, `skillReady`, `passiveProc`, `provingTelemetry`, `rarityUnlock` and the left or right `step`, each declared by the module that emits it.
- **Deterministic `step.ts` Ordering & Backward-Compatible `save.ts` Zod Migrations**: Enforce exact fixed-step (`1/60 s`) execution order in `src/sim/step.ts` and add backward-compatible Zod defaults in `src/sim/save.ts` for `locked`, `grantedSkills`, `stash`, `loadouts`, `weaponRack`, `hubBounties`, and `telemetryWall`.

## Capabilities Touched

- `sector1-sim-contracts`

## Impact

- Unifies Sector I Hub and Sector 01 simulation layers.
- Guarantees deterministic execution and backward compatibility without breaking existing saves or test hooks.
