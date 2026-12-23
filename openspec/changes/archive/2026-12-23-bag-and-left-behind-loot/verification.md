# Verification for bag-and-left-behind-loot

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Item left behind | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Floor exit preserves rolls. A full bag or a field command leaves the shelf intact. Free outpost collection succeeds once. |
| Shelf full | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Twelve slots evict tier 3 before tier 4 and the oldest first on equal tiers. |
| Common items | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Tiers 1 and 2 stay off the shelf while tier 3 qualifies. |
| Game closed | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Repeated floor saves preserve live drops. JSON reload restores one shelf item and no ground copy. Death preserves only earlier floors. |
| New character | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — A fresh character has no recovered items after loading a character with a populated shelf. |
| Mark up to tier 2 | `tests/unit/sim/bagCare.test.ts`, `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at c78ef3b4 — The toolbar chooses tier 2. Simulation marks unlocked tiers 1 and 2, skips locked and equipped items and clears all marks. |
| Sold by mistake | `tests/unit/sim/bagCare.test.ts`, `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at c78ef3b4 — The merchant offers the original item at 40 Scrip. A round trip restores exact rolls and balance. Only the ten latest sales survive travel and none survive reload. |
| Move to the lock button | `tests/browser/hud.browser.test.ts`, `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | PASS 2026-12-22 at c78ef3b4 — Click or focus holds selection across pointer movement. Lock targets the selected id. Double-click, Enter and Equip activate gear. The paperdoll and damage change after a single step. |

## Integration evidence on 23 December 2026

At `614720f0` verification passed 5,096 unit, 907 Chromium and 104 Playwright
tests after resuming the preview stage on the original build. At `92017a1d`
with the additional dispatch tests, the six focused unit suites for bounties,
stash, bag and recovery passed 48 tests. Chromium passed 47 cases across
bounty focus, hub storage and character equipment. These include returned
focus, preset recovery, duplicate bounty claims and the buyback display.
