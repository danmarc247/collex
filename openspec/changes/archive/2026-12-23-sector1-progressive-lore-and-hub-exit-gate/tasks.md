# Tasks: Sector 1 Progressive Lore and Hub-Exit Gate

## 1. Pure Simulation Gate & Progressive Lore State

- [x] 1.1 Add `outpost2GateState` (`'locked_zones' | 'awaiting_exit_lore' | 'authorized_open'`), `krollTransitAuthorized`, and `telemetrySealSigned` fields plus `authorizeOutpost2Exit` transition helpers in `src/sim/systems/sectorProgress.ts`.
- [x] 1.2 Update `canTravelToHub` in `src/sim/systems/sectorProgress.ts` and `tryDeployToHub` in `src/sim/systems/sectorRunCoordinator.ts` so `'awaiting_exit_lore'` blocks `'hub_foundry'` travel and returns the diegetic Kroll/telemetry-seal prompt (depends: 1.1).
- [x] 1.3 Add `log-sector-07` (Cyanotype Vault archive log) and a deterministic `unlockLoreForSector1Progress` helper in `src/sim/lore/codexArchive.ts` mapping `0/3`, `1/3`, `2/3`, `3/3`, and pre-exit seal milestones (depends: 1.1).
- [x] 1.4 Align `hubProgression.ts` Sector 01 telemetry tracking (`SECTOR_01_TOTAL_WINGS` / 3-zone clearance plaques) with `corroded_noir`, `subdeck_media`, and `cyanotype_vault` (depends: 1.1).

## 2. Narrative Ink Knots & Operator Router Parity

- [x] 2.1 Reconcile `ACT1_OPERATOR_BEATS` in `src/sim/npc/hubInteractionRouter.ts` so every `0/3`, `1/3`, `2/3`, `3/3`, and pre-exit `inkKnot` matches `story/act1.ink` and move `ch02b_solis_calibration` behind `corroded_noir` clearance (depends: 1.1).
- [x] 2.2 Author missing `0/3` arrival knots (`hub_pell_arrival`, `hub_maren_arrival`), Zone 2 (`hub_pell_subdeck_clear`, `hub_maren_subdeck_clear`, `hub_kroll_subdeck_clear`), Zone 3 (`hub_pell_cyanotype_clear`), and `hub_outpost2_telemetry_seal` in `story/act1.ink`, then run `npm run story:build` (depends: 2.1).

## 3. Persistence, Outpost-04 Landmarks & HUD

- [x] 3.1 Extend `SaveSchema` and `resolveSaveDefaults` in `src/sim/save.ts` with backward-compatible persistence for `sectorProgress`, `codexArchive`, and `seenBeatIds` (depends: 1.1, 1.3, 2.1).
- [x] 3.2 Update `src/game/view/level/hubLandmarks.ts` and `src/game/hud/telemetryWallPanel.ts` to display the 3 canonical Sector 1 zones and boss plaques (`THE RORSCHACH AUDITOR`, `DECK-05 SOVEREIGN`, `PRUSSIAN ARCHITECT`) (depends: 1.4).
- [x] 3.3 Update `src/game/hud/sectorClearanceHud.ts` to render the `'awaiting_exit_lore'` lock badge and diegetic Transit Lift block prompt directing K-04 to Vesper Kroll (depends: 1.2).

## 4. Verification & Scenario Tests

- [x] 4.1 Add unit tests covering `S-01` (initial `0/3` lore, `'locked_zones'`, and arrival-only beacons without post-zone-1 leakage) (depends: 1.3, 2.1).
- [x] 4.2 Add unit tests covering `S-02` (`1/3` and `2/3` progressive Codex log, operator `!` beat, and diorama milestone unlocks while gate stays `'locked_zones'`) (depends: 1.3, 2.1).
- [x] 4.3 Add unit tests covering `S-03` (3rd zone clear transitioning `outpost2GateState` to `'awaiting_exit_lore'` while keeping `hub_foundry` locked) (depends: 1.1, 1.2).
- [x] 4.4 Add unit tests covering `S-04` (diegetic Transit Lift block prompt returned by `canTravelToHub` while in `'awaiting_exit_lore'`) (depends: 1.2).
- [x] 4.5 Add unit tests covering `S-05` (completing Kroll authorization + Final Outpost-04 Telemetry Seal flipping `'awaiting_exit_lore'` to `'authorized_open'`, emitting `nextHubUnlocked`, and unlocking `'log-sector-06'`) (depends: 1.1, 1.3).
- [x] 4.6 Add unit tests covering `S-06` (Zod save round-trip for gate state/codex/seenBeatIds and 100% `ACT1_OPERATOR_BEATS` knot parity against `story/act1.ink`) (depends: 2.2, 3.1).
- 4.7 Run `npm run verify` and capture fixed-camera Outpost-04 verification screenshot with `?forceWebGL=1` showing 3/3 plaques and gate state (depends: 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6). **Moved.** The wall with three plaques cannot be opened by a player yet: Collex-q5vp.16.
