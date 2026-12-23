# Design: Sector 1 Progressive Lore and Hub-Exit Gate

## Applicable Skills & Systems
- **Skills**: `spec-workflow`, `game-systems`, `ink-story`, `ui-input-accessibility`, `test-strategy` (governed by [AGENTS.md](file:///Users/daniel/Documents/Collex/AGENTS.md)).
- **Pure Simulation (`src/sim`)**:
  - `src/sim/systems/sectorProgress.ts` (`outpost2GateState`, pre-exit authorization flags, `canTravelToHub` diegetic block prompt)
  - `src/sim/systems/sectorRunCoordinator.ts` (zone-clear lore unlock sync + pre-exit gate transition)
  - `src/sim/npc/hubInteractionRouter.ts` (`ACT1_OPERATOR_BEATS` knot parity, `0/3`–`3/3` gating, pre-exit seal beats)
  - `src/sim/npc/hubProgression.ts` (align 3-zone Sector 01 telemetry wall & debrief sync)
  - `src/sim/lore/codexArchive.ts` (deterministic zone-clear telemetry log catalog & unlock mapping)
  - `src/sim/save.ts` (backward-compatible Zod persistence for `sectorProgress`, `codexArchive`, `seenBeatIds`)
- **Ink Story (`story/`)**: `story/act1.ink` (reconciled knot IDs, `0/3` arrival beats, Zone 2 & Zone 3 operator debriefs, Final Outpost-04 Telemetry Seal).
- **View & HUD (`src/game`)**:
  - `src/game/view/level/hubLandmarks.ts` (3-node Sector 01 hologram & plaque sync)
  - `src/game/hud/sectorClearanceHud.ts` (diegetic `awaiting_exit_lore` lift block prompt + badge)
  - `src/game/hud/telemetryWallPanel.ts` (3-zone plaque alignment with `corroded_noir`, `subdeck_media`, `cyanotype_vault`)

## Hub-Exit Gate State Machine (`outpost2GateState`)

```mermaid
stateDiagram-v2
    [*] --> locked_zones: "Init 0/3 Zones Cleared"
    locked_zones --> locked_zones: "1/3 or 2/3 Zones Cleared (Lore + Node Unlocked)"
    locked_zones --> awaiting_exit_lore: "3rd Zone Cleared (All 3 Sector 1 Zones = cleared)"
    awaiting_exit_lore --> awaiting_exit_lore: "Lift Interact Blocked -> Diegetic Prompt (Report to Kroll !)"
    awaiting_exit_lore --> authorized_open: "Kroll Transit Auth + Final Outpost-04 Telemetry Seal"
    authorized_open --> [*]: "canTravelToHub('hub_foundry') = true"
```

## Progressive Lore Unlock Matrix (`0/3` -> `3/3`)

| Stage | Trigger | `outpost2GateState` | Codex Telemetry Logs Unlocked | Operator `!` Debrief Beats | Outpost-04 Environmental State |
|---|---|---|---|---|---|
| `0/3` Arrival | Initial boot at Outpost-04 | `locked_zones` | `log-sector-01` (Relay 09 Containment Dispatch) | `supervisor_sector01_briefing` (`ch01_kroll_briefing`), `merchant_arrival` (`hub_pell_arrival`), `gaffer_rig_calibration` (`hub_maren_arrival`) | 0/3 diorama nodes lit; 0/3 plaques mounted; Threat Core pulsing crimson |
| `1/3` Zone 1 | `corroded_noir` cleared (Rorschach Auditor defeated) | `locked_zones` | `log-sector-02` (Sodium Corridor 07), `log-sector-05` (Drainage Spine 02 Slurry) | `merchant_post_corroded_noir` (`hub_pell_corroded_clear`), `gaffer_post_corroded_noir` (`ch02b_solis_calibration` / `hub_maren_corroded_clear`), `supervisor_post_corroded_noir` (`hub_kroll_corroded_clear`), plus `merchant_post_first_death` (`hub_pell_first_death`) if `deaths >= 1` | Hologram node 1 lit cyan; Plaque 1 mounted (`CORRODED NOIR // RORSCHACH AUDITOR`) |
| `2/3` Zone 2 | `subdeck_media` cleared (Deck-05 Sovereign defeated) | `locked_zones` | `log-sector-03` (Batch-04 Proxy Manifest), `log-sector-04` (Optics Variance 0.04) | `merchant_post_subdeck_media` (`hub_pell_subdeck_clear`), `gaffer_post_subdeck_media` (`hub_maren_subdeck_clear`), `supervisor_post_subdeck_media` (`hub_kroll_subdeck_clear`) | Hologram nodes 1–2 lit cyan; Plaque 2 mounted (`SUB-DECK MEDIA // DECK-05 SOVEREIGN`) |
| `3/3` Zone 3 | `cyanotype_vault` cleared (Prussian Architect defeated) | `awaiting_exit_lore` | `log-sector-07` (Cyanotype Vault Etched Steel Archive) | `gaffer_post_cyanotype_vault` (`hub_maren_cyanotype_clear`), `merchant_post_cyanotype_vault` (`hub_pell_cyanotype_clear`), plus mandatory pre-exit `supervisor_outpost2_authorization` (`hub_kroll_all_zones_clear`) | All 3/3 hologram nodes lit cyan; Plaque 3 mounted (`CYANOTYPE VAULT // PRUSSIAN ARCHITECT`); Lift interlock amber |
| Pre-Exit Auth | Kroll Sign-Off + Telemetry Seal completed | `authorized_open` | `log-sector-06` (Chronometer Bus Frozen at 04:04) | `hub_outpost2_telemetry_seal` cleared; all `!` beacons extinguished | Threat Core shifts to stabilized cyan; Lift interlock green; `hub_foundry` travel allowed |

## Architecture & Persistence Trade-offs
- **Dual-Flag Gate Resolution**: `SectorProgressState` tracks `krollTransitAuthorized: boolean` and `telemetrySealSigned: boolean`, deriving `outpost2GateState` deterministically. Existing saves where `canAccessOutpost2 === true` without explicit gate flags migrate safely to `authorized_open` so returning players are never softlocked.
- **Order-Independent Resilience**: Although the canonical order is `corroded_noir` -> `subdeck_media` -> `cyanotype_vault`, per-zone Codex and operator unlocks key off zone IDs while `awaiting_exit_lore` triggers strictly when `clearedCount === 3`.
- **Canonical Reference Matrix**: Full narrative audit, beat transcripts, and tag specifications live in [sector1-progressive-lore-matrix.md](file:///Users/daniel/Documents/Collex/docs/lore/sector1-progressive-lore-matrix.md).
