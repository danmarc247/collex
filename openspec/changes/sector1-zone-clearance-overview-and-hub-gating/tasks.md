# Tasks: Sector 1 Zone Clearance Overview and Hub Gating

- [x] 1.1 Implement Sector 1 zone clearance state tracking and Zod schema updates in `src/sim/systems/sectorProgress.ts` and `src/sim/save.ts`.
- [x] 1.2 Implement `getSector1Overview(state)` aggregation function returning zone details and counts.
- [x] 1.3 Implement `canTravelToHub(state, hubId)` strict unlocking gate for Outpost II (`hub_foundry`).
- [x] 1.4 Implement `nextHubUnlocked` event emission and final zone clearance trigger.
- [x] 1.5 Implement pure read-only predicate `isFinalSectorUnlocked(completedSectors, requiredSectors)`.
- [x] 1.6 Build Swiss-brutalist Sector 1 Zone Checklist HUD component (`SectorOverviewHUD`).
- [x] 1.7 Add comprehensive unit tests for sector progress, hub gating, and predicates in `tests/sectorProgress.test.ts`.
- [x] 1.8 Verify implementation against strict OpenSpec requirements and trace check.
