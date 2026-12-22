# Verification Traceability: gorgeous-character-sheet-and-inventory

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `inventorySheet.test.ts` (`toggle_lock`, `bagLogic` filter/sort, Combat Profile formulas, `1-2-3-4` skill preview)
- Browser suite: `inventorySheet.browser.test.ts` (3-column layout, `>= 12px` typography floor, dual-mode Profile/Comparison, socket badges, GSAP close/`Escape`, keyboard/gamepad traversal)
- Rig viewport suite: `rigViewport.browser.test.ts` (3D K-04 drag-rotate, weapon/ailment glow, pause-on-close, `?forceWebGL=1` 60 FPS budget)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| 3-column layout fits 1280x720 and 4K without overflow or microscopic text | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Text scale 0.85 and 1.3 preserve minimum 12px floor and zero overflow | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Rig viewport orbits on drag and updates weapon silhouette on equip | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Active ailment state updates rig viewport glow without mutating ECS | `tests/unit/hud/rigViewport.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — Frozen burn and shock inputs produce distinct red and blue preview lighting without mutation |
| Rig viewport halts rendering when inventory closes | `tests/unit/hud/rigViewport.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — Closing an active viewport cancels the scheduled frame and prevents further ticks |
| Equipped gear renders socketed Lens and Cue badges in slot cells | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Granted Skill Preview Strip displays 1-2-3-4 skills from equipped loadout | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Filter pills narrow bag cells without mutating simulation inventory | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Sort cycle orders bag items deterministically by Tier, Level, and Value | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Lock toggle protects bag items from scrap, sell, and drop commands | `tests/unit/sim/economyLock.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — A single locked pair of boots survives drop, merchant sale and scrap with denial events and unchanged balances |
| Combat Profile renders Offense, Survival, Mobility, Passives, and Ailment Mastery | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Hovering or focusing a stat row reveals its live simulation formula | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Hovering or focusing a bag item switches right column to Side-by-Side Comparison | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Exiting item focus restores the D3 Combat Profile mode | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Close button and Escape work immediately during GSAP reveal | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Keyboard and gamepad traverse slots, bag cells, filters, and inspector controls | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Open sheet maintains 60 FPS frame budget under ?forceWebGL=1 | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
