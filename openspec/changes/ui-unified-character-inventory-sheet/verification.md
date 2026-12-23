# Verification Traceability: ui-unified-character-inventory-sheet

Implemented unit verification suite:
- Unit suite: `tests/unit/hud/unifiedCharacterSheet.test.ts` (`unsocket`, `toggle_junk`, `salvage_junk`, lock protection, `assign_skill` eligibility gating, `bagLogic` `ALL/GEAR/AUGMENTATIONS/JUNK` filters & `RARITY/POWER/SLOT` sorts, `compareStats` deltas, `sheetRegistry` tab/drawer lifecycle, 3-column DOM integration, Detailed Stats Drawer, Inline Augmentation Socket Drawer, Side-by-Side Comparison Tooltip, Chassis Profile terminology guard with zero "class" strings) — passed 2026-12-20.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening via I or C renders the unified 3-column sheet | `tests/unit/hud/unifiedCharacterSheet.test.ts` (3-column DOM integration) | UI-IMPL-CHARINV | passed 2026-12-20 |
| Unified sheet fits 1280x720 and 4K viewports within frame budget under forceWebGL | `tests/browser/characterScreen.browser.test.ts` ("full sheet at …") | Collex-go3c.1 | PARTLY VERIFIED 2026-12-23, working tree on 0a4fdfd0. Passed at 1280x720 and 3840x2160 in Chromium: columns, chart labels, 12 px floor, and the sheet's own script and layout work per frame (median at most 16.6 ms, p95 at most 33 ms). Open: real frame times of the whole game on hardware with `?forceWebGL=1`. |
| Left column displays rig preview, progression, Chassis Profile badge, and core attributes | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Toggling the Detailed Stats Drawer expands and collapses derived combat metrics | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Closing the sheet pauses the 3D rig viewport render loop | `tests/browser/rigViewport.browser.test.ts` | Collex-8e33 | PASS 2026-12-23 at b4003668 — Closing stopped draws, including when renderer initialization completed after closing. Reopening resumed updates. |
| Paperdoll displays all 6 equipment slots with rarity borders, item level, and socket pips | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Clicking a socketed paperdoll slot opens the inline Augmentation Socket Drawer | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Socketing and unsocketing an augmentation updates ECS state deterministically in one step | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Filter pills narrow bag view without mutating ECS inventory | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Sort control deterministically orders bag items by Rarity, Power, or Slot | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Hovering or focusing a bag item renders a Side-by-Side Comparison Tooltip with green and red deltas | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Affix roll bar shows how high the roll is | `tests/browser/itemInspector.browser.test.ts` | Collex-go3c.3 | PASS 2026-12-23, working tree on 0a4fdfd0 |
| Double-click, Enter or Equip equips a bag item and updates paperdoll and stats in one step | `tests/browser/hud.browser.test.ts`, `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at c78ef3b4 — One equip command swaps the worn weapon and updates the slot and damage in one step. |
| Marking bag items as junk and invoking Quick-Salvage converts unlocked junk into Tape and Bolts | `tests/unit/hud/unifiedCharacterSheet.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — toggle_junk flips junk on unlocked items, rejects locked items, and lock clears junk · salvage_junk pays for each unlocked junk item exactly what scrapping it alone pays |
| All sheet chrome, typography, and rarity borders resolve from skinTokens.css variables | Planned check in `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |
| Registering an external tab or drawer extension mounts cleanly without modifying core sheet code | `tests/unit/hud/unifiedCharacterSheet.test.ts` | UI-IMPL-CHARINV | passed 2026-12-20 |

## Additional checks outside the current scenarios

- Marking bag items as junk and invoking Quick-Salvage converts unlocked junk into Scrip and Tape & Bolts — `tests/unit/hud/unifiedCharacterSheet.test.ts` — UI-IMPL-CHARINV — passed 2026-12-20
