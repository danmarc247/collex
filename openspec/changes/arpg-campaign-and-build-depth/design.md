# Design: ARPG Campaign Architecture and Modular Build Depth

Follows [AGENTS.md](../../../AGENTS.md) (no `three` or DOM imports in `src/sim/`, fixed `1/60 s` deterministic step, WebGPU/TSL with `?forceWebGL=1` fallback).

## Applicable Skills

- `game-systems` (Koota ECS traits/systems, XState v5 machines, deterministic PRNG, Zod save migration)
- `threejs-webgpu-tsl` (TSL beacon, shield, bulkhead, and boss telegraph shaders)
- `ui-input-accessibility` (HUD panels for Directives, Rig Loadout, Canisters, Sync Streak, Fabrication Bench)
- `ink-story` (Directive dialogue & terminal narrative hooks)
- `test-strategy` & `verify-game` (unit, determinism, perf benchmark, and browser verification)

## Framework Mapping & Subsystem Architecture

| Subsystem | Installed Framework | Primary Modules | Responsibility |
|---|---|---|---|
| Campaign Acts, Directives, Gates, Boss Bulkheads | `xstate` v5 (`5.33.5`) | `src/sim/campaign/campaignMachine.ts`, `src/sim/campaign/directives.ts` | Pure deterministic finite state machine tracking Installments I–IV, active Directive stages, unlocked gates/relays, Directive rollback, and Boss Bulkhead phase transitions (`1 -> 2 -> 3`). |
| Combat Entities, Rig Loadout, Canisters, 3-Layer Defense | `koota` (`0.6.6`) | `src/sim/traits.ts`, `src/sim/systems/rigSkills.ts`, `src/sim/systems/canisters.ts`, `src/sim/systems/combatLayers.ts` | ECS traits (`CampaignState`, `RigLoadout`, `Keystones`, `UtilityCanisters`, `DefenseLayers`, `SyncStreak`, `CurrencyWallet`) and fixed-step systems wired into `src/sim/step.ts`. |
| Hostile Modifiers & Dynamic Field Events | `@yantra-core/sutra` (`1.8.0`) | `src/sim/systems/hostileMods.ts`, `src/sim/systems/fieldEvents.ts` | Declarative rule trees evaluating elite/rare hostile modifier tags (`armored_plating`, `arc_charged`, `thermal_leach`, `phase_shielded`, `haste_servo`) and mid-sector Field Event triggers/win-loss windows (`hold_relay`, `escort_drone`, `rigged_cache`, `elite_bounty`). |
| Boss & Event Encounter Behaviors | `yuka` (`0.7.8`) | `src/sim/ai/bossPhases.ts`, `src/sim/ai/fieldEventBehaviors.ts` | Steering and phase-driven behavior states for Boss Bulkhead phases (`70%`, `35%`) and `escort_drone` / wave-rush Field Event actors. |
| Directive Dialogue & Terminal Triggers | `inkjs` (`2.4.0`) | `src/game/story/directiveBridge.ts`, `story/*.ink` | Maps `talk` and `interact_terminal` Directive stages to Ink knots; advancing an Ink knot emits a deterministic sim command to complete the stage. |
| Save & Migration Schemas | `zod` (`4.6.7`) | `src/sim/save.ts` | Versioned schema extensions for unlocked Transit Relays, completed Directives, Checkpoint anchor, Rig Loadout, allocated Keystones, Canister definitions, and Currency Wallet. |
| World Visuals & Telegraphs | `three/webgpu`, `three/tsl` (`0.187.0`) | `src/game/view/campaignBeacons.ts`, `src/game/view/shieldFx.ts`, `src/game/view/bossBulkhead.ts` | Read-only TSL shaders for Transit Relay pylons, Return Tether portals, Capacitor Shield Fresnel recharge pulses, and Boss Bulkhead energy gates (WebGPU + `?forceWebGL=1`). |
| HUD & Loadout Panels | `zustand` (`5.1.0`) | `src/game/hud/store.ts`, `src/game/hudSync.ts`, `src/game/hud/campaignHud.ts`, `src/game/hud/loadoutHud.ts` | Copies minimal immutable snapshots from `src/sim/summary.ts` into the HUD store: Directive tracker, Sync Streak banner, 3-slot Canister bar, 4-slot Rig Loadout swapper, and Outpost Fabrication Bench modal. |

## Core Data & Math Flows

### 1. Campaign & Transit Flow (`src/sim/campaign/`)
- **Directive Machine**: `createCampaignActor(snapshot)` runs synchronously inside `step()` using `xstate` v5 transitions (`ADVANCE_STAGE`, `COMPLETE_DIRECTIVE`, `ROLLBACK_DIRECTIVE`, `UNLOCK_RELAY`, `SEAL_BULKHEAD`, `BOSS_PHASE`, `UNSEAL_BULKHEAD`). No wall-clock timers; all timeouts (e.g., Return Tether `180` steps, Sync Streak `240` steps, Field Event windows) decrement on fixed steps.
- **Return Tether & Checkpoints**: `tetherChannelSteps` increments while channeling and resets to `0` on any incoming hit (`> 0` post-mitigation damage). Completing `180` steps stores `{ sectorId, x, z }` in `tetherAnchor` and switches `currentSectorId` to the current Act's Sector Outpost. Checkpoints update on sector entry, Directive stage completion, and Boss Bulkhead entry.

### 2. Modular Skill & Fabrication Math (`src/sim/systems/rigSkills.ts`, `src/sim/items/fabrication.ts`)
- **Linked Support Resolution**: For each of the `4` Rig Skill slots, deduplicate linked Support Modules by `supportId` keeping only the highest `tier`, then fold multiplicative `damageMult`, `costMult`, additive `extraProjectiles`, `areaMult`, and `ailmentChanceBonus`.
- **Frictionless Swapping**: `setSkillVariant`, `equipRigSkill`, and `linkSupportModule` require `player.combatCooldownSteps === 0` and slot `cooldownSteps === 0`; otherwise return `{ ok: false, reason }` with zero mutation.
- **Keystone Overrides**: Applied during stat aggregation and hit resolution (`thermal_overdrive`, `capacitor_lattice`, `kinetic_lock`) with explicit trade-offs so each Keystone reshapes build scaling without unconditional power creep.
- **Currency Fabrication**: Uses `sim.rng` (`pure-rand`) exclusively. `calibrator` upgrades `common -> tuned` (+1 affix), `reindexer` rerolls all non-bench affixes, `overclock_core` adds an affix up to rarity cap, and Outpost Bench recipes stamp a deterministic explicit affix at fixed currency cost.

### 3. Charge Canisters & 3-Layer Defense Pipeline (`src/sim/systems/canisters.ts`, `src/sim/systems/combatLayers.ts`)
- **Canister Refill**: On hostile death, add `TIER_CHARGES[tier]` (`normal: 1`, `elite: 3.5`, `rare: 6`, `boss: 11`) clamped to `maxCharges` across all `3` slots. On critical hit, if `critChargeCooldownSteps === 0`, add `1` charge and set cooldown to `60` steps. Entering any Sector Outpost sets all slots to `maxCharges`.
- **Two-Stage Damage Conversion**:
  1. Stage 1 (Skill-intrinsic): normalize source conversion percentages if sum `> 100%`, split base damage by type.
  2. Stage 2 (Global gear/Keystone): convert remaining unconverted base damage, normalizing if sum `> 100%`.
  3. Scale each damage packet by the sum of applicable `% increased` multipliers from both its origin type and final type, then multiply by `more` multipliers. DoTs bypass conversion completely.
- **3-Layer Mitigation Order**:
  1. **Reactive Evasion** (attack hits only, skipped for hazards/DoTs): maintain `evasionEntropy` in `[0, 100)`. Add `hitChance = clamp(100 - evadeChancePct, 5, 95)`; if `evasionEntropy >= 100`, attack hits and subtract `100`, else evaded.
  2. **Ballistic Armor** (kinetic hits only, skipped for DoTs): `reduction = min(0.90, armor / (armor + 5 * rawKinetic))`.
  3. **Resistance & Penetration**: for each final damage type, `effResist = clamp(targetResist - finalTypePenetration, -100, 75)` without mutating stored `targetResist`. Penetration never applies to ailment DoTs.
  4. **Capacitor Shield -> HP**: deduct remaining damage from `shield` first, overflow to `hp`. Any damage resets `shieldRechargeDelaySteps = 120`; when `0`, recharge `shield` at `shieldRechargePerSec / 60` per step.
