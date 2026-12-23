## Approach

Unify the three navigation views—Circular Radar (`src/game/hud/minimap/radar.ts`), Local Fog-of-War Hex Map (`src/game/hud/minimap/overlay.ts`), and World Sector Atlas (`src/game/hud/worldMap.ts`)—under `DESIGN.md` Layout and Swiss Telemetry tokens (`1px` hairline grids, `#000000` matte backdrop, `#18E0D0` cyan active rails, `#FF2442` crimson boss tags, `IBM Plex Mono` headers).

## Applicable Skills and Rules

- `ui-input-accessibility`: Keyboard navigation, `role="dialog"`, `aria-modal="true"`, focus trapping, and clean `capturesInput()` gating.
- `game-systems` & `AGENTS.md` Rule 3: All three map scales are read-only projections of `SECTORS`, `TILESETS`, `TILESET_ECOLOGIES`, and `HudState`.

## Modules Touched

- `src/game/hud/worldMap.ts`: Atlas dialog, 5-column Sector grid, node rendering, URL deployment helper (`buildDeployUrl` extracted for pure unit testing).
- `src/game/hud/index.ts`: Mutual exclusion between `[M]` Local Map and `[N]` World Sector Atlas.
- `src/game/hud/minimap.ts` & `src/game/hud/minimap/overlay.ts`: Optional `[ATLAS N]` header trigger linking Local Map directly to World Sector Atlas.
- `src/game/hud/hud.css`: `.dlg-world-map`, `.wm-grid`, `.wm-sector`, `.wm-node`, `.wm-swatch`, `.wm-tag` styles.

## Travel

The HUD reads campaign progress and the current gate report. Live clicks issue gate commands without reloading. The final gate supplies current story facts and remaining conditions. Only `?dev=1` enables direct URL inspection of every node.
