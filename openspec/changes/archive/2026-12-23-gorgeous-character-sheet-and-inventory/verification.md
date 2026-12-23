# Verification Traceability: gorgeous-character-sheet-and-inventory

The current unified sheet shares these checks with `ui-unified-character-inventory-sheet`. The shipped filters and sorting options differ from this earlier proposal. Its original categories, combat profile and frame budget still need separate assessment.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| 3-column layout fits 1280x720 and 4K without overflow or microscopic text | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Text scale 0.85 and 1.3 preserve minimum 12px floor and zero overflow | `tests/browser/characterScreen.browser.test.ts` | Collex-t31t | PASS 2026-12-23 at b4003668 — Both text scales kept visible labels at least 12px and all three columns within 1280×720 with an item selected. |
| Rig viewport orbits on drag and updates weapon silhouette on equip | `tests/browser/rigViewport.browser.test.ts` | Collex-8e33 | PASS 2026-12-23 at b4003668 — A real WebGL 2 draw followed pointer drag and the equipped weapon mesh changed. |
| Active ailment state updates rig viewport glow without mutating ECS | `tests/unit/hud/rigViewport.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — Frozen burn and shock inputs produce distinct red and blue preview lighting without mutation |
| Rig viewport halts rendering when inventory closes | `tests/browser/rigViewport.browser.test.ts` | Collex-8e33 | PASS 2026-12-23 at b4003668 — Closing stopped draws and suspended renderer updates even during initialization. |
| Equipped gear renders socketed Lens and Cue badges in slot cells | `tests/browser/characterScreen.browser.test.ts` | Collex-t31t | PASS 2026-12-23 at b4003668 — The legendary chest showed +3 and two pips. Removing Amber emptied the first pip and the accessible name still identified Echo as the Cue. |
| Granted Skill Preview Strip displays 1-2-3-4 skills from equipped loadout | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Filter pills narrow bag cells without mutating simulation inventory | `tests/browser/outpostContracts.browser.test.ts`, `tests/unit/hud/unifiedCharacterSheet.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium clicked all four filters and checked displayed IDs and unchanged items. |
| Sort cycle orders bag items deterministically by Rarity, Power, and Slot | `tests/browser/outpostContracts.browser.test.ts`, `tests/unit/hud/unifiedCharacterSheet.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium cycled all three modes. Unit tests check stable ordering and ID tie-breaking. |
| Lock toggle protects bag items from scrap, sell, and drop commands | `tests/unit/sim/economyLock.test.ts` | Collex-lmux | PASS 2026-12-22 at 254ad494 — A single locked pair of boots survives drop, merchant sale and scrap with denial events and unchanged balances |
| Combat Profile renders Offense, Survival, Mobility, Passives, and Ailment Mastery | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Hovering or focusing a stat row reveals its live simulation formula | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Hovering or focusing a bag item switches right column to Side-by-Side Comparison | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Exiting item focus restores the D3 Combat Profile mode | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
| Close button and Escape work immediately during GSAP reveal | `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 at b4003668 — Both paths cancelled the active reveal before its first frame, cleared motion styles and released input. |
| Keyboard and gamepad traverse slots, bag cells, filters, and inspector controls | `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 at b4003668 — Tab and controller navigation each reached filters, sort and all 40 bag items from the weapon slot, locked the selected item, wrapped focus and dismissed the sheet. |
| Open sheet maintains 60 FPS frame budget under ?forceWebGL=1 | Planned check in `tests/browser/characterScreen.browser.test.ts` | Collex-lmux | Pending implementation |
