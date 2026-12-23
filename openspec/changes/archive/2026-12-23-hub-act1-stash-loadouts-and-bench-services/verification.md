# Verification Traceability: hub-act1-stash-loadouts-and-bench-services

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
| Bulk-scrapping unlocked tier 1 junk items | `tests/unit/sim/hubStorage.test.ts`, `tests/unit/hud/stashPanel.test.ts`, `tests/browser/hubStorage.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 662895ab — Confirmed marked tier 1 salvage persisted across reload. Unmarked, locked and higher-tier gear survived, and stale payouts and same-price substitutions were rejected. |
| Dismissing service panels with Escape key | `tests/unit/hud/overlayMachine.test.ts`, `tests/browser/hubStorage.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at 62bdfea4 — The shared state machine dismisses stash and calibration on Escape or an outside click, releases input and restores original gameplay focus even after switching services. |

## Integration evidence on 23 December 2026

At `614720f0` verification passed 5,096 unit, 907 Chromium and 104 Playwright
tests after resuming the preview stage on the original build. At `92017a1d`
with the additional dispatch tests, the six focused unit suites for bounties,
stash, bag and recovery passed 48 tests. Chromium passed 47 cases across
bounty focus, hub storage and character equipment. These include returned
focus, preset recovery, duplicate bounty claims and the buyback display.
