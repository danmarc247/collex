# Verification Traceability: hub-act1-stash-loadouts-and-bench-services

Planned test targets:
- Unit suite: `stash.test.ts`, `loadouts.test.ts` (3-tab persistence, transfers, locked items, preset save/apply, missing item fallback)
- Browser suite: `stashServices.browser.test.ts` (stash HUD, calibration bench loadouts, quick-prep service, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening and navigating stash tabs | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Stash persistence across save load cycles | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Depositing and withdrawing items deterministically | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Locked item protection against transfer | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Loading legacy save without stash data | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Saving a loadout preset at Calibration Bench | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Applying a saved loadout preset | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Applying loadout with missing components | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Refilling stims and cleansing ailments | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Bulk-scrapring unlocked tier 1 junk items | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |
| Dismissing service panels with Escape key | Planned check in `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Pending |

## Additional checks outside the current scenarios

- Persistent multi-tab stash navigation and save persistence — Planned unit test (stash.test.ts) — TBD — Pending implementation
- Deterministic stash transfers and locked item protection — Planned unit test (stash.test.ts) — TBD — Pending implementation
- Backward-compatible stash Zod save schema loading — Planned unit test (stash.test.ts) — TBD — Pending implementation
- Saving and applying 3-slot loadout presets — Planned unit test (loadouts.test.ts) — TBD — Pending implementation
- Graceful missing component handling in loadouts — Planned unit test (loadouts.test.ts) — TBD — Pending implementation
- Outpost-04 1-click quick-prep and bulk-scrap execution — Planned unit test (loadouts.test.ts) — TBD — Pending implementation
- Accessible HTML/CSS HUD panels and Escape dismissal — Planned browser test (stashServices.browser.test.ts) — TBD — Pending implementation
