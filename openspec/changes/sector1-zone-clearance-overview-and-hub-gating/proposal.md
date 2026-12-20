# Proposal: Sector 1 Zone Clearance Overview and Hub Gating

## Problem
Sector 1 contains three combat zones (`corroded_noir`, `subdeck_media`, `cyanotype_vault`), but there is currently no structured tracking of their clearance states (`'uncleared' | 'in_progress' | 'cleared'`), no persistence in save files, no overview UI component, and no strict gating preventing premature travel to Outpost II (`hub_foundry`).

## Solution
1. **Sector 1 Zone Clearance Overview (`src/sim/systems/sectorProgress.ts`)**:
   - Implement state tracking for all Sector 1 combat zones with backward-compatible Zod schemas in `save.ts`.
   - Provide `getSector1Overview(state)` returning zone labels, statuses, boss defeated flags, counts, and remaining zone IDs.
2. **Strict Next-Hub Unlock Gate**:
   - Gate Outpost II (`hub_foundry`) access so it remains locked until all Sector 1 zones are fully cleared.
   - Enforce via pure-sim `canTravelToHub(state, hubId)` and emit `nextHubUnlocked` when the final zone is cleared.
3. **Clear HUD Overview UI**:
   - Add a Swiss-brutalist Sector 1 Zone Checklist showing zone statuses, progress summaries, and lock badges.
4. **Final Map Lock Invariant**:
   - Provide a pure read-only predicate `isFinalSectorUnlocked(completedSectors, requiredSectors)`.
