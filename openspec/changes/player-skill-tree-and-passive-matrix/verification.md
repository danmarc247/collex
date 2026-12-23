# Verification Traceability: player-skill-tree-and-passive-matrix

Planned test targets (created when implementation begins — see `tasks.md` 1.9–1.10):
- Unit suite: `skillTree.test.ts` (node unlocking, Ballistics/Arc/Optics stats, Scrip respec, determinism)
- Browser suite: `skillTree.browser.test.ts` (HUD graph UI interaction, node tooltips, allocation rendering)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Allocating ballistics nodes increases projectile impact | No live check yet. Former check `passiveMatrix.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Allocating capacitor keystones improves energy recharge | No live check yet. Former check `passiveMatrix.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Allocating mobility nodes enhances dodge recovery | No live check yet. Former check `passiveMatrix.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Respecing skill tree deducts Scrip and refunds points | No live check yet. Former check `passiveMatrix.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
