## 1. Icon set

- [x] 1.1 Failing unit tests for the set: every base, gem, cue and the brick has its own icon; unknown base falls back; coordinates inside 2 to 22; one stroke, at most one accent
- [x] 1.2 `src/game/hud/itemIcons.ts`: the builder and the table; draw the 12 weapon icons (3 pole-cannons, 3 batons, 2 shotguns, 2 rifles, 2 prop-tools)
- [x] 1.3 Draw the 15 gear icons (3 head, 3 chest, 3 gloves, 3 boots, 3 lanyard)
- [x] 1.4 Draw the 4 lens gems, 4 cue cores and the prop brick
- [x] 1.5 Draw the 6 dashed slot placeholders (one per entry of `ITEM_SLOTS`)

## 2. In the interface

- [x] 2.1 Failing browser tests: inventory cell shows the icon and keeps its label; icons are decorative; no per-frame work
- [x] 2.2 Inventory cells, equipment slots and vendor entries show the icon (`itemIcons.css` holds the rules)
- [x] 2.3 The current inspector shows the icon at 32 px alongside the tier name. The review sheet retains its 48 px sample.

## 3. Review

- [x] 3.1 Review sheet in the debug view (every icon, name, 24, 48 and 96 px)
- [x] 3.2 Lead looks at the sheet and at the inventory, and redraws what reads badly (seen at 2x density, 1211 and 846 px wide: the measurement mark is left out below 40 px, bag and slot icons are 32 px and shrink in small cells; captures in `review/2026-12-19/item-icons/`; 640x360 waits for the HUD scale bead `Collex-duc`)
- [x] 3.3 Owner signs off the icon set (owner approved current visuals 2026-12-22, Collex-qy1a)
