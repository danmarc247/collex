# Proposal: UI polish pass (HUD, menus and panels)

## Why

The owner asked for the whole UI to be more beautiful within the existing style. A baseline capture of every surface at 1280x720, 1920x1080 and 640x360 shows mostly layout defects, not a style problem: all fourteen status chips are always drawn, the clearance and boss panels waste or collide with space, small buttons render at full size, and the title screen loses its last lines at 720p.

## What Changes

- Action dock: unchanged. The owner decided on 2026-12-21 to keep it as it is on main (Collex-v6r6).
- Status chips: only relevant chips are drawn; passives with nothing to report become quiet text.
- Top centre: place, clearance and boss readouts form one compact column that never overlaps.
- Buttons: a working small size, and a focus outline that is distinct from hover.
- Panels: greeting padding, station panels that do not cover subtitles, denser inventory, settings controls in palette.
- Title: every control reachable at 640x360, nothing cut at 720p, no live backdrop blur.
- No new visual identity, packages, assets, sim changes or gameplay behaviour.

## Impact

- Code: `src/game/hud/**` only.
- Builds on `ui-compact-unified-action-dock`, `kinetic-editorial-ui`, `ui-unified-character-inventory-sheet`, `hud-viewport-scale` and `menu-screen-stack`. HUD scaling above 1080p stays with `hud-viewport-scale`.
- Look change: needs the owner's sign-off (AGENTS.md rule 13).
