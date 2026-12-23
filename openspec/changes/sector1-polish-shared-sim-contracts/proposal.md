# Proposal: Sector 01 Polish Shared Simulation Contracts

Define exact, deterministic shared simulation contracts (`src/sim/`) required to integrate all Sector I Hub and Sector 01 systems without merge conflicts or layer violations.

## What Changes

- **ECS Traits (`src/sim/traits.ts`)**: Add `Ailments`, `SkillLoadout`, `PassiveSkills`, and `HubServices` attached cleanly on player creation and reset deterministically on hub return or respawn.
- **Unified Action & Command Contracts (`src/sim/actions.ts`)**: Implement `skill1` through `skill4` intents, `assignSkill`, `swapSkillSlots`, `toggle_lock`, `stash_deposit`, `stash_withdraw`, `loadout_save`, `loadout_apply`, `quick_prep`, `select_proving_mode`, and `apply_ailment`.
- **Typed SimEvent Extensions (`src/sim/events.ts`)**: Add `ailmentTick`, `ailmentProc`, `ailmentCleanse`, `skillCast`, `skillHit`, `skillReady`, `passiveProc`, `provingTelemetry`, `rarityUnlock`, and L/R stride `step` events.
- **Deterministic `step.ts` Ordering & Backward-Compatible `save.ts` Zod Migrations**: Enforce exact fixed-step (`1/60 s`) execution order in `src/sim/step.ts` and add backward-compatible Zod defaults in `src/sim/save.ts` for `locked`, `grantedSkills`, `stash`, `loadouts`, `weaponRack`, `hubBounties`, and `telemetryWall`.

## Capabilities Touched

- `sector1-sim-contracts`

## Impact

- Unifies Sector I Hub and Sector 01 simulation layers.
- Guarantees deterministic execution and backward compatibility without breaking existing saves or test hooks.
