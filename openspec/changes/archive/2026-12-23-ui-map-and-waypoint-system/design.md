# Design: UI Map and Waypoint System

Follows the architectural rules in [AGENTS.md](../../../../AGENTS.md).
Applicable project skills: `ui-input-accessibility`, `test-strategy`, `performance-budgets`, `verify-game`.

## Layer & File Impact
- `src/sim/`: **No changes.** Reads existing `worldToHex`, `hexToWorld`, `hexWorldBounds` from `src/sim/hex` and `hexFov` from `src/sim/level/rotAdapter`.
- `src/engine/`: **No changes.** Continues using `createViewportCache` in `overlay.ts`.
- `src/game/hud/state.ts`: **Read-only consumption** of existing `HudState` fields (`map`, `me`, `azimuth`, `dots`, `minimap`, `place`, `sectorClearance`, `decay`, `settings`). No new simulation writes or `HudIntents` required.
- `src/game/hud/minimap/`:
  - `registry.ts` (**new**): `registerMapMarkerProvider`, provider types, marker collection, and fog/legend filtering.
  - `tokens.ts` (**new**): Reads `--map-*` CSS custom properties from the minimap root (cached per theme/rev) so Canvas 2D painters and CSS chrome share one skinnable token surface.
  - `geometry.ts`: Add `radarZoomSteps` (`[2.2, 3.4, 5.0]` px/m), update `arriveRadius` from `1.2` to `3.5` m, add pure `resolveActiveWaypoint(...)` and `formatDistanceMetres(...)` helpers.
  - `data.ts`: Extend `Waypoint` with `source: 'custom' | 'objective'` and optional `label`.
  - `icons.ts`: Add generic provider marker shapes (`diamond`, `star`, `pin`, `ring`, `chevron`, `cross`) alongside existing 10 built-in icon kinds; resolve colors via CSS token palette with safe defaults.
  - `radar.ts`: Accept dynamic `radarScale` from zoom step, render translucent + hairline facing/heading directional cone, render unified active waypoint rim chevron + distance readout (`42 m`), and render registered provider markers.
  - `overlay.ts`: Add `mode: 'panel' | 'transparent'` (Diablo-style translucent overlay vs full tactical panel), upgrade header with `s.place` + `s.sectorClearance` progress, turn legend into interactive category toggle buttons (including dynamic provider categories), render glowing custom waypoint pin + provider markers.
  - `minimap.css`: Define `--map-*` CSS custom properties for frame, disc, walls, floor, cone, waypoint accent, and transparent overlay styling.
- `src/game/hud/minimap.ts`: Wire radar zoom state (`[+]`/`[-]` buttons), `3.5 m` custom waypoint auto-clear, active waypoint resolution, provider registry subscription, and overlay mode toggle.

## Key Architectural Decisions

### 1. Skinnable CSS Token Bridge (`tokens.ts` + `minimap.css`)
All visual styling (border frame, disc background, explored/visited floor, wall fill, heading cone fill/stroke, waypoint glow, danger red, transparent overlay opacity) is declared as `--map-*` custom properties on `.hud .minimap`. `readMapTokens(el)` reads computed styles once on mount and on theme/class changes, feeding a plain palette object into `radar.ts`, `staticLayer.ts`, `icons.ts`, and `overlay.ts`. This avoids per-frame `getComputedStyle` layout thrashing while allowing any tileset or accessibility skin to restyle both DOM and Canvas layers via CSS alone.

### 2. Corner Minimap Zoom & Live Heading Cone
- `GEOMETRY.radarZoomSteps = [2.2, 3.4, 5.0]` (wide / standard / close, defaulting to index `1` = `3.4` px/m).
- Compact `[+]` and `[-]` buttons docked to the minimap frame adjust the zoom index and trigger an immediate redraw; `radarRangeMetres(size, scale)` automatically recomputes the visible radius so rim chevrons and pack pings stay mathematically exact.
- The player's facing/heading cone renders a subtle translucent sector fill (`--map-cone-fill`) bounded by crisp hairlines (`--map-cone-stroke`, half-angle `0.45 rad`) rotated by `s.me.angle` and `s.azimuth`, staying locked to live facing.

### 3. Dual-Mode Large Tactical Map (`[M]`)
- **`panel` mode** (default): Centered tactical panel with dark scrim, Sector & Zone header (`s.place`), Clearance progress indicator (`s.sectorClearance.pct` or `RM visited/total` fallback), pan/zoom canvas, and interactive Legend sidebar.
- **`transparent` mode** (Diablo-style overlay): Toggled via a header/toolbar button (e.g., `OVERLAY` / `PANEL`) or `Tab` while map is open. Removes opaque panel fill (`background: transparent`, `--map-overlay-alpha` on map canvas), hides non-essential chrome, and keeps the player playing seamlessly underneath while preserving pan/zoom/waypoint clicks on the map or quick close via `[M]`/`Esc`.
- **Interactive Legend**: Each legend entry is a `<button aria-pressed="true|false">` toggling visibility of its category on both the Large Map and (optionally) tracking provider categories dynamically. Clicking a hidden category restores it immediately.

### 4. Unified Waypoint & Rim Directional Guidance
Pure helper `resolveActiveWaypoint(customPin, dots, providerMarkers)`:
1. If a custom player pin exists, it is the active waypoint (`source: 'custom'`).
2. Otherwise, if a provider marker with `rimPointer: true` (highest priority) or an open `exit` dot exists, it acts as the active objective beacon (`source: 'objective'`).
3. On both maps, the active waypoint renders its pulsing pin marker (`--map-waypoint-color`; static when `reducedMotion: true`).
4. On the Corner Minimap, when `dist > radarRangeMetres(size, scale)`, a directional rim chevron points along `rimAngle(dx, dz, azimuth)` and a compact distance readout (`${Math.round(dist)} m`, e.g., `42 m`) updates live on the minimap readout / rim badge.
5. Custom pins auto-clear in `minimap.ts` when `Math.hypot(wp.x - s.me.x, wp.z - s.me.z) <= 3.5` (`GEOMETRY.arriveRadius = 3.5`). Objective/exit beacons are owned by game state and are never auto-cleared by HUD arrival logic.

### 5. Expandable Marker Provider Registry (`registry.ts`)
```ts
export type MapMarkerVisibility = 'visible' | 'revealed' | 'always';

export interface MapMarker {
  id: string;
  x: number;
  z: number;
  category: string;
  shape?: 'dot' | 'diamond' | 'star' | 'pin' | 'ring' | 'cross' | IconKind;
  color?: string;
  label?: string;
  priority?: number;
  visibility?: MapMarkerVisibility; // default: 'revealed'
  rimPointer?: boolean;
  pulse?: boolean;
}

export interface MapMarkerContext {
  scene: HudState['scene'];
  depth: number;
  me: HudState['me'];
  decay: number;
}

export interface MapMarkerProvider {
  id: string;
  label: string;
  category: string;
  defaultVisible?: boolean;
  getMarkers(ctx: MapMarkerContext): readonly MapMarker[];
}

export function registerMapMarkerProvider(provider: MapMarkerProvider): () => void;
```
- Duplicate provider IDs replace the prior registration deterministically.
- `collectProviderMarkers(ctx, fog, hiddenCategories)` runs during the throttled 20 Hz redraw, isolates provider errors (a throwing provider is caught and skipped without breaking map rendering), enforces `visibility` against `FogLayer` (`visible` -> `fog.isVisible`, `revealed` -> `fog.isRevealed`, `always` -> shown), and sorts by `priority` ascending so high-priority pins draw on top.
- Registered categories automatically appear in the Large Tactical Map's interactive Legend.

## Performance Budget
- Redraw throttle remains at most 20 Hz (`MINIMAP.minRedrawMs = 50`) for both radar and overlay live layers.
- Fog-of-war FOV and canvas paints run only when the player changes hex cells.
- CSS token reads occur only on initialization or explicit theme change, never per frame.
- Combined radar + overlay live redraw stays under `1.5 ms` average per redraw on reference hardware.
