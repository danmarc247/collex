# Verification Traceability: hub-act1-stash-loadouts-and-bench-services

Planned test targets:
- Unit suite: `stash.test.ts`, `loadouts.test.ts` (3-tab persistence, transfers, locked items, preset save/apply, missing item fallback)
- Browser suite: `stashServices.browser.test.ts` (stash HUD, calibration bench loadouts, quick-prep service, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Persistent multi-tab stash navigation and save persistence | Planned unit test (stash.test.ts) | TBD | Pending implementation |
| Deterministic stash transfers and locked item protection | Planned unit test (stash.test.ts) | TBD | Pending implementation |
| Backward-compatible stash Zod save schema loading | Planned unit test (stash.test.ts) | TBD | Pending implementation |
| Saving and applying 3-slot loadout presets | Planned unit test (loadouts.test.ts) | TBD | Pending implementation |
| Graceful missing component handling in loadouts | Planned unit test (loadouts.test.ts) | TBD | Pending implementation |
| Outpost-04 1-click quick-prep and bulk-scrap execution | Planned unit test (loadouts.test.ts) | TBD | Pending implementation |
| Accessible HTML/CSS HUD panels and Escape dismissal | Planned browser test (stashServices.browser.test.ts) | TBD | Pending implementation |
