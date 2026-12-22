# Verification for bag-and-left-behind-loot

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Item left behind | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Floor exit preserves rolls. A full bag or a field command leaves the shelf intact. Free outpost collection succeeds once. |
| Shelf full | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Twelve slots evict tier 3 before tier 4 and the oldest first on equal tiers. |
| Common items | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Tiers 1 and 2 stay off the shelf while tier 3 qualifies. |
| Game closed | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — Repeated floor saves preserve live drops. JSON reload restores one shelf item and no ground copy. Death preserves only earlier floors. |
| New character | `tests/unit/sim/recoveryShelf.test.ts` | Collex-lmux | PASS 2026-12-22 at 34205efb — A fresh character has no recovered items after loading a character with a populated shelf. |
| Mark up to tier 2 | Planned check in `tests/unit/hud/bagLogic.test.ts` | Collex-lmux | Pending |
| Sold by mistake | Planned check in `tests/unit/hud/bagLogic.test.ts` | Collex-lmux | Pending |
| Move to the lock button | Planned check in `tests/unit/hud/bagLogic.test.ts` | Collex-lmux | Pending |
