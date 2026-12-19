## Why

The item icon set (`item-icons`) gave 42 items an original hairline drawing. The rest of the interface still has no artwork of its own: the title is Bodoni text with a wave glyph, the seven station panels differ only by a name, the minimap and atlas legends use small shapes drawn in canvas code (`src/game/hud/minimap/icons.ts`), and the hotbar shows text labels. The owner's goal of 19 Dec 2026 asks for "real proper artwork". At 24 px the review also found the icons for the shotguns, the rifles, the Cable Truncheon, the Steel-Toe Treads and the prop brick weak: the long thin forms blur into a single line or into each other.

## What Changes

- A title mark: a symbol on the 24-unit grid and a wordmark COLLEX built from straight hairline segments on a 6-unit grid with one glitch cut. Drawn as vector paths, no font.
- Eight station glyphs, one per entry of `STATION_KINDS` (`merchant`, `gaffer`, `supervisor`, `vending`, `proptable`, `dubbing`, `gate`, `exit`), shown in each station panel header and in the atlas and minimap legends.
- Six map glyphs for the minimap and atlas legends: player, exit, station, boss, cache, unexplored. The minimap's other marker shapes (`minimap-plus`) are untouched; these six get SVG artwork for the legends and the atlas and the radar draws the same shapes from the same path data.
- Seven hotbar glyphs: attack, dodge, stim, gear, and the states ready, cooling, empty.
- A redraw of 7 item icons that read weakly at 24 px: `pneumatic_shotgun`, `slurry_shotgun`, `telephoto_rifle`, `longlens_rifle`, `cable_truncheon`, `steel_toe_treads` and `prop_brick`.
- A review sheet in the debug view with every glyph at 24, 48 and 96 px.

The drawing language is the one of `item-icons/design.md`: 24 by 24 grid, drawing inside 2 to 22, one 1.25 stroke in `currentColor`, square caps, miter joins, at most one solid accent, no gradient, glow or shadow. All of it is drawn by us. Nothing is copied from another interface kit, icon font or game.

## Capabilities

### New Capabilities
- `interface-glyphs`: the title mark, station, map and hotbar glyphs, the redrawn item icons and the review sheet.

### Modified Capabilities
None. `item-icons` stays as it is; this change replaces the drawings of seven of its entries and its tests keep their rules (live area, one stroke, one accent).

## Out of scope

- Animated glyphs, 3D models, textures, bitmap images, icon fonts.
- Changing which marker the minimap shows for which entity (`minimap-plus`).
- The title screen's motion (`kinetic-editorial-ui`).

## Impact

- New: `src/game/hud/glyphs.ts` (table and builder, reuses the item icon builder), `src/game/hud/glyphs.css`, `src/game/hud/debug/glyphsTab.ts`, tests.
- Changed: `src/game/hud/itemIcons.ts` (seven entries), `src/game/hud/menus.ts` (title mark), `src/game/hud/stations/index.ts` and `common.ts` (header glyph), `src/game/hud/hotbar.ts`, `src/game/hud/minimap/icons.ts` and the legend (shared path data), `src/game/hud/debugAtlas.ts` (the tab).
- No new package, no new asset source, no image request. HUD chunk grows by at most 8 kB gzip.
- Look change: needs the owner's sign-off (AGENTS.md rule 13).
