## Why

The owner's goal of 19 Dec 2026 asks to "start finding an creating real proper artwork". The inventory, the vendor lists and the item tooltip show an item only as a tier shape and a name: a Rebar Pole-Cannon and a Visitor Pass look the same until read. The 80-reference review scored the interface highest of all areas (3.5 of 5) and asks for a clinical, hairline look (`style-refs/NOTES.md`: ref-10, ref-11, ref-30, ref-37: "crisp minimalist white SVG ... glyphs", 1 px hairlines, no glow, no gradients). An icon per item type in that language is original artwork that no asset source has to supply and that no other agent is working on.

## What Changes

- An original set of line icons, drawn for this game: one for each of the 27 item bases (12 weapons, 15 pieces of gear), one for each of the 4 lens gems and 4 cue cores, one for the prop brick, and one placeholder for each of the 6 equipment slots when empty (42 drawings in all).
- One design language for the whole set (see `design.md`): 24 by 24 grid, one hairline stroke weight, square caps, no fills except one small solid accent block, no gradients, glow or shadow. Each icon is a flat technical elevation of the object with one measurement mark.
- The icons are data in the HUD code (inline SVG, no image files, no network request), coloured by `currentColor` so the tier colour and the decay palette apply.
- Inventory cells, equipment slots, vendor entries and the item tooltip show the icon. The tier shape, pips and tier name stay: tier is still never colour alone.
- A review sheet in the debug view lists every icon with its item name at 24, 48 and 96 px.

Out of scope: 3D models or textures, animated icons, icons for affixes or stations, changes to `hud.css` beyond what the icons need (their rules live in their own stylesheet).

## Impact

- New: `src/game/hud/itemIcons.ts`, `src/game/hud/itemIcons.css`, tests.
- Changed: `src/game/hud/itemview.ts`, `src/game/hud/inventory.ts`, the vendor and equipment views that list items, the debug view (one sheet).
- No simulation change, no new package, no new asset source.
- Look change: needs the owner's sign-off (AGENTS.md rule 13).
