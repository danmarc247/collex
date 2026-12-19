## 1. Icon set

- [ ] 1.1 Failing unit tests for the set: every base, gem, cue and the brick has its own icon; unknown base falls back; coordinates inside 2 to 22; one stroke, at most one accent
- [ ] 1.2 `src/game/hud/itemIcons.ts`: the builder and the table; draw the 12 weapon icons (3 pole-cannons, 3 batons, 2 shotguns, 2 rifles, 2 prop-tools)
- [ ] 1.3 Draw the 15 gear icons (3 head, 3 chest, 3 gloves, 3 boots, 3 lanyard)
- [ ] 1.4 Draw the 4 lens gems, 4 cue cores and the prop brick
- [ ] 1.5 Draw the 7 dashed slot placeholders

## 2. In the interface

- [ ] 2.1 Failing browser tests: inventory cell shows the icon and keeps its label; icons are decorative; no per-frame work
- [ ] 2.2 Inventory cells, equipment slots and vendor entries show the icon (`itemIcons.css` holds the rules)
- [ ] 2.3 Item tooltip shows the icon at 48 px

## 3. Review

- [ ] 3.1 Review sheet in the debug view (every icon, name, 24, 48 and 96 px)
- [ ] 3.2 Lead looks at the sheet at 1x and 2x pixel density and at the inventory at 640x360 and 1280x720, and redraws what reads badly
- [ ] 3.3 Owner signs off the icon set
