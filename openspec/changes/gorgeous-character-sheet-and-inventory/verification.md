# Verification Traceability: gorgeous-character-sheet-and-inventory

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `inventorySheet.test.ts` (`toggle_lock`, `bagLogic` filter/sort, Combat Profile formulas, `1-2-3-4` skill preview)
- Browser suite: `inventorySheet.browser.test.ts` (3-column layout, `>= 12px` typography floor, dual-mode Profile/Comparison, socket badges, GSAP close/`Escape`, keyboard/gamepad traversal)
- Rig viewport suite: `rigViewport.browser.test.ts` (3D K-04 drag-rotate, weapon/ailment glow, pause-on-close, `?forceWebGL=1` 60 FPS budget)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| 3-column layout fits 1280x720 and 4K without overflow or microscopic text | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Text scale 0.85 and 1.3 preserve minimum 12px floor and zero overflow | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Rig viewport orbits on drag and updates weapon silhouette on equip | Planned browser test (rigViewport) | TBD | Pending implementation |
| Active ailment state updates rig viewport glow without mutating ECS | Planned browser test (rigViewport) | TBD | Pending implementation |
| Rig viewport halts rendering when inventory closes | Planned browser test (rigViewport) | TBD | Pending implementation |
| Equipped gear renders socketed Lens and Cue badges in slot cells | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Granted Skill Preview Strip displays 1-2-3-4 skills from equipped loadout | Planned unit test (inventorySheet) | TBD | Pending implementation |
| Filter pills narrow bag cells without mutating simulation inventory | Planned unit test (inventorySheet) | TBD | Pending implementation |
| Sort cycle orders bag items deterministically by Tier, Level, and Value | Planned unit test (inventorySheet) | TBD | Pending implementation |
| Lock toggle protects bag items from scrap, sell, and drop commands | Planned unit test (inventorySheet) | TBD | Pending implementation |
| Combat Profile renders Offense, Survival, Mobility, Passives, and Ailment Mastery | Planned unit test (inventorySheet) | TBD | Pending implementation |
| Hovering or focusing a stat row reveals its live simulation formula | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Hovering or focusing a bag item switches right column to Side-by-Side Comparison | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Exiting item focus restores the D3 Combat Profile mode | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Close button and Escape work immediately during GSAP reveal | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Keyboard and gamepad traverse slots, bag cells, filters, and inspector controls | Planned browser test (inventorySheet) | TBD | Pending implementation |
| Open sheet maintains 60 FPS frame budget under ?forceWebGL=1 | Planned browser test (rigViewport) | TBD | Pending implementation |
