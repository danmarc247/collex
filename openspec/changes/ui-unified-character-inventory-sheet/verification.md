# Verification Traceability: ui-unified-character-inventory-sheet

Planned test targets (created during implementation — see `tasks.md` 1.1–4.1):
- Unit suite: `tests/unit/unifiedCharacterSheet.test.ts` (`unsocket`, `toggle_junk`, `salvage_junk`, lock protection, `bagLogic` filter/sort/power, `compareStats` deltas, `sheetRegistry` lifecycle)
- Browser suite: `tests/browser/unifiedCharacterSheet.browser.test.ts` (`[I]`/`[C]` hotkeys, 3-column layout at 1280×720 & 4K, 12 px typography floor, Chassis Profile badge copy check, Detailed Stats Drawer, Paperdoll + inline Augmentation Socket Drawer, Side-by-Side Comparison Tooltip, `skinTokens.css` variable overrides, extension tab/drawer mount & keyboard navigation)
- Rig & E2E suite: `tests/e2e/unifiedCharacterSheet.spec.ts` (`?forceWebGL=1` frame budget <= 16.6 ms / no frame > 33 ms, rig viewport pause-on-close, screenshot capture)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening via I or C renders the unified 3-column sheet | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Unified sheet fits 1280x720 and 4K viewports within frame budget under forceWebGL | Planned e2e test (`unifiedCharacterSheet.spec.ts`) | TBD | Pending implementation |
| Left column displays rig preview, progression, Chassis Profile badge, and core attributes | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Toggling the Detailed Stats Drawer expands and collapses derived combat metrics | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Closing the sheet pauses the 3D rig viewport render loop | Planned e2e test (`unifiedCharacterSheet.spec.ts`) | TBD | Pending implementation |
| Paperdoll displays all 6 equipment slots with rarity borders, item level, and socket pips | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Clicking a socketed paperdoll slot opens the inline Augmentation Socket Drawer | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Socketing and unsocketing an augmentation updates ECS state deterministically in one step | Planned unit test (`unifiedCharacterSheet.test.ts`) | TBD | Pending implementation |
| Filter pills narrow bag view without mutating ECS inventory | Planned unit test (`unifiedCharacterSheet.test.ts`) | TBD | Pending implementation |
| Sort control deterministically orders bag items by Rarity, Power, or Slot | Planned unit test (`unifiedCharacterSheet.test.ts`) | TBD | Pending implementation |
| Hovering or focusing a bag item renders a Side-by-Side Comparison Tooltip with green and red deltas | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Click or double-click equips a bag item and updates paperdoll and stats in one step | Planned unit & browser test (`unifiedCharacterSheet.test.ts`) | TBD | Pending implementation |
| Marking bag items as junk and invoking Quick-Salvage converts unlocked junk into Tape and Bolts | Planned unit test (`unifiedCharacterSheet.test.ts`) | TBD | Pending implementation |
| All sheet chrome, typography, and rarity borders resolve from skinTokens.css variables | Planned browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
| Registering an external tab or drawer extension mounts cleanly without modifying core sheet code | Planned unit & browser test (`unifiedCharacterSheet.browser.test.ts`) | TBD | Pending implementation |
