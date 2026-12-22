# Verification Traceability: hub-act1-stash-loadouts-and-bench-services

Planned test targets:
- Unit suite: `stash.test.ts`, `loadouts.test.ts` (3-tab persistence, transfers, locked items, preset save/apply, missing item fallback)
- Browser suite: `stashServices.browser.test.ts` (stash HUD, calibration bench loadouts, quick-prep service, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening and navigating stash tabs | `tests/unit/hud/stashPanel.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — renders 3 stash tabs and 40-slot grid with tier bars, item names, lock badges, and withdraw callbacks |
| Stash persistence across save load cycles | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — persists stash via StashDataSchema including locked flag and handles legacy saves |
| Depositing and withdrawing items deterministically | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — deposits and withdraws items deterministically while respecting locked items |
| Locked item protection against transfer | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — deposits and withdraws items deterministically while respecting locked items |
| Loading legacy save without stash data | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — persists stash via StashDataSchema including locked flag and handles legacy saves |
| Saving a loadout preset at Calibration Bench | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — saves and applies 3 named loadout presets including gear and 1-2-3-4 skills |
| Applying a saved loadout preset | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — saves and applies 3 named loadout presets including gear and 1-2-3-4 skills |
| Applying loadout with missing components | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — gracefully handles missing, scrapped, and stashed items without throwing |
| Refilling stims and cleansing ailments | `tests/unit/sim/hubStashLoadouts.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — quickPrepSummary and executeQuickPrep refill stims and cleanse ailments deterministically |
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
