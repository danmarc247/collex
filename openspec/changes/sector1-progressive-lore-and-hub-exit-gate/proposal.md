# Proposal: Sector 1 Progressive Lore and Hub-Exit Gate

## Problem
Sector 1 currently disconnects progression from Outpost-04 (`projection_sanctuary`) narrative pacing and permits bypassing pre-departure lore:
1. `src/sim/systems/sectorProgress.ts` sets `canAccessOutpost2 = true` and adds `hub_foundry` to `unlockedHubs` the instant all 3 Sector 1 zones (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) reach `'cleared'`, allowing Unit K-04 to leave for Outpost II without completing Vesper Kroll's transit authorization or final Outpost-04 telemetry seal.
2. `src/sim/npc/hubInteractionRouter.ts` lists 11 `ACT1_OPERATOR_BEATS`, of which 6 reference mismatched knot names relative to `story/act1.ink` (`merchant_post_*` vs `hub_pell_*`, `gaffer_post_*` vs `hub_maren_*`, `supervisor_post_*` / `supervisor_outpost2_authorization` vs `hub_kroll_*`), 2 (`merchant_post_subdeck_media`, `supervisor_post_subdeck_media`) lack Ink knots altogether, and `gaffer_rig_calibration` (`ch02b_solis_calibration`) leaks post-Corroded-Noir damage at `0/3`.
3. `src/sim/lore/codexArchive.ts` lacks deterministic progressive unlocks across `0/3`, `1/3`, `2/3`, and `3/3` cleared zones, while `hubLandmarks.ts`, `hubProgression.ts`, and `telemetryWallPanel.ts` still model 5 wings and `VULC-9 SLAG CONSTRUCT` instead of Sector 1's 3 zones.

## Solution
1. Introduce a deterministic `outpost2GateState` (`'locked_zones' | 'awaiting_exit_lore' | 'authorized_open'`) in `sectorProgress.ts` so clearing all 3 zones enters `'awaiting_exit_lore'` and blocks the Sector 2 Transit Lift with a diegetic prompt until mandatory pre-exit lore completes.
2. Reconcile `ACT1_OPERATOR_BEATS` with `story/act1.ink`, adding clean `0/3`, `1/3`, `2/3`, `3/3`, and mandatory pre-exit authorization + telemetry seal beats.
3. Bind Sector 1 Codex telemetry logs and Outpost-04 diorama nodes/plaques (`0/3` -> `3/3`) to zone clearance, persisted via `save.ts`.

## Out of Scope
- Sector 2 (`hub_foundry`) combat zones, Sector 3–5 story acts, multiplayer sync, or new external packages/assets.

## Packages / Asset Sources
- None added.

## AGENTS.md Rule Exceptions
- None.
