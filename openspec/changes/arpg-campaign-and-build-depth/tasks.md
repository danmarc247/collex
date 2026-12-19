# Tasks: ARPG Campaign Architecture and Modular Build Depth

## 1. Campaign Structure (`src/sim/campaign/`, `src/sim/systems/`)
- [ ] 1.1 Define `CampaignState`, `Checkpoint`, `TetherAnchor`, `SyncStreak`, and `FieldEventState` traits in `src/sim/traits.ts` and wire defaults into `src/sim/create.ts` and `src/sim/summary.ts`.
- [ ] 1.2 Implement `xstate` v5 Act-by-Act Directive machine in `src/sim/campaign/campaignMachine.ts` and `src/sim/campaign/directives.ts` (Installments I–IV, stage progression, gate unlocks, deterministic Directive rollback).
- [ ] 1.3 Implement Transit Relay unlock/travel, interruptible `180`-step Outpost Return Tether, and automated Checkpoint respawn in `src/sim/systems/campaignTransit.ts` and wire actions into `src/sim/actions.ts` and `src/sim/step.ts`.
- [ ] 1.4 Implement `@yantra-core/sutra` dynamic mid-sector Field Events (`hold_relay`, `escort_drone`, `rigged_cache`, `elite_bounty`) in `src/sim/systems/fieldEvents.ts` and `yuka` encounter behaviors in `src/sim/ai/fieldEventBehaviors.ts`.
- [ ] 1.5 Implement `240`-step Sync Kill-Streak escalation (`15/30/50` tiers -> `1.5x/2.0x/3.0x` XP payout) in `src/sim/systems/syncStreak.ts` and staged Boss Bulkhead phase transitions (`70%`, `35%`, gate unseal) in `src/sim/ai/bossPhases.ts`.

## 2. Modular Skills, Keystones, Fabrication & Hostile Mods (`src/sim/`)
- [ ] 2.1 Implement `RigLoadout` (4 Active Rig Skills x 4 Linked Support Modules with highest-tier deduplication) and out-of-combat Tactical Mod Variant swapping in `src/sim/systems/rigSkills.ts`.
- [ ] 2.2 Implement Keystone Chassis Overrides (`thermal_overdrive`, `capacitor_lattice`, `kinetic_lock`) in `src/sim/systems/keystones.ts` and integrate with stat aggregation.
- [ ] 2.3 Implement deterministic Currency Fabrication (`calibrator`, `reindexer`, `overclock_core`) and Outpost Fabrication Bench recipes in `src/sim/items/fabrication.ts`.
- [ ] 2.4 Implement `@yantra-core/sutra` Hostile Modifier ruleset (`armored_plating`, `arc_charged`, `thermal_leach`, `phase_shielded`, `haste_servo`) in `src/sim/systems/hostileMods.ts` scaling hostile combat stats, drops, and canister charge yield.

## 3. Charge Canisters, 3-Layer Defense & Save Schema (`src/sim/`)
- [ ] 3.1 Implement `3`-slot kill-charged Utility Canisters (`normal: 1`, `elite: 3.5`, `rare: 6`, `boss: 11`, crit refill `60`-step cooldown, Outpost full refill) in `src/sim/systems/canisters.ts`.
- [ ] 3.2 Implement 3-layer defense mitigation (entropy-based Reactive Evasion, Ballistic Armor formula, Capacitor Shield `120`-step recharge delay), two-stage Damage Conversion, and Resistance Penetration isolated from ailment DoTs in `src/sim/systems/combatLayers.ts`.
- [ ] 3.3 Extend `zod` save schemas in `src/sim/save.ts` to persist campaign Directives, unlocked Relays, Checkpoint, Rig Loadout, Keystones, Canisters, and Currency Wallet.

## 4. Ink Story, TSL Visuals & Zustand HUD (`src/game/`)
- [ ] 4.1 Wire `inkjs` Directive `talk` and `interact_terminal` triggers in `src/game/story/directiveBridge.ts`.
- [ ] 4.2 Add read-only WebGPU/TSL visuals for Transit Relays, Return Tether beacons, Capacitor Shield shimmer, and Boss Bulkhead barriers in `src/game/view/campaignBeacons.ts`, `src/game/view/shieldFx.ts`, and `src/game/view/bossBulkhead.ts`.
- [ ] 4.3 Extend `zustand` HUD store (`src/game/hud/store.ts`, `src/game/hudSync.ts`) and build HTML/CSS panels for Directive tracker, Sync Streak banner, 3-slot Canister bar, 4-slot Rig Loadout swapper, and Outpost Fabrication Bench.

## 5. Scenario Tests, Benchmarks & Verification
- [ ] 5.1 Unit tests for `campaign-structure` scenarios in `tests/unit/sim/campaignStructure.test.ts` (Directives, rollback, Relays, Return Tether interrupt/return, Checkpoint revive, Field Events, Sync Streak XP, Boss Bulkhead phases).
- [ ] 5.2 Unit tests for `modular-skill-and-build-depth` scenarios in `tests/unit/sim/modularBuildDepth.test.ts` (Linked Supports, duplicate highest-tier rule, out-of-combat vs in-combat swap, Keystones, Currency Fabrication & Bench determinism, Sutra Hostile Modifiers).
- [ ] 5.3 Unit + benchmark tests for `charge-flasks-and-combat-layers` scenarios in `tests/unit/sim/combatLayersAndCanisters.test.ts` (Canister kill/Outpost refill & activation, Evasion entropy, Armor formula, Capacitor Shield recharge, two-stage Conversion, Penetration vs DoT isolation, `< 4 ms` step budget).
- [ ] 5.4 Browser integration test in `tests/browser/campaignAndBuildHud.browser.test.ts` verifying Transit Relay/Tether/Shield/Bulkhead TSL rendering (`?forceWebGL=1`), read-only render sync, and HUD updates.
- [ ] 5.5 Run `npm run verify`, capture fixed-camera screenshots of Outpost Transit Relay, active Capacitor Shield, Boss Bulkhead, and Loadout/Canister HUD for owner review, and reconcile `verification.md`.
