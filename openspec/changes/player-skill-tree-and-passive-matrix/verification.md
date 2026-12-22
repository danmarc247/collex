# Verification Traceability: player-skill-tree-and-passive-matrix

Planned test targets (created when implementation begins — see `tasks.md` 1.9–1.10):
- Unit suite: `skillTree.test.ts` (node unlocking, Ballistics/Arc/Optics stats, Scrip respec, determinism)
- Browser suite: `skillTree.browser.test.ts` (HUD graph UI interaction, node tooltips, allocation rendering)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Allocating ballistics nodes increases projectile impact | `tests/unit/sim/passiveMatrix.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — matches Ballistics specialization spec: 3 allocated points grant +15% projectile impact and +10% stagger threshold |
| Allocating capacitor keystones improves energy recharge | `tests/unit/sim/passiveMatrix.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — matches Arc specialization spec: unlocking Capacitor Keystone grants +25% reload speed and -20% recharge delay |
| Allocating mobility nodes enhances dodge recovery | `tests/unit/sim/passiveMatrix.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — matches Optics specialization spec: dodge cooldown decreases deterministically by 15% per allocated node tier |
| Respecing skill tree deducts Scrip and refunds points | `tests/unit/sim/passiveMatrix.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — matches Outpost respec spec: 12 allocated points and 500 Scrip resets for 100 Scrip leaving 400 Scrip and baseline stats |
