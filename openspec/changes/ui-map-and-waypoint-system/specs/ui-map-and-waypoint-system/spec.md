## ADDED Requirements

### Requirement: Corner Minimap Zoom and Skinnable Heading Cone
The corner minimap SHALL render fog-of-war explored terrain, walls, doors/exits, player position, a live facing/heading directional cone, and entity blips (enemies, elites/rares, bosses, vendors/NPCs, loot drops, destructible crates) inside a CSS-token-skinnable frame (`--map-*`), and SHALL provide `[+]` and `[-]` zoom controls cycling discrete radar scale steps (`2.2`, `3.4`, `5.0` px/m) without mutating simulation state.

#### Scenario: Corner minimap zoom controls adjust visible radar range
- **WHEN** the player activates the minimap zoom-in (`[+]`) or zoom-out (`[-]`) control
- **THEN** the radar scale steps cleanly within `[2.2, 3.4, 5.0]` px/m, `radarRangeMetres` updates accordingly, and the corner canvas redraws immediately at the new zoom level

#### Scenario: Live heading cone tracks player facing and camera azimuth
- **WHEN** the player's facing angle `me.angle` or camera `azimuth` changes
- **THEN** the directional heading cone rotates to match `rimAngle(cos(me.angle), sin(me.angle), azimuth)` with half-angle `0.45 rad` using `--map-cone-fill` and `--map-cone-stroke` tokens

#### Scenario: CSS custom property skinning overrides minimap palette
- **WHEN** `--map-frame-border`, `--map-disc-bg`, or `--map-waypoint-color` CSS tokens are overridden on the HUD root
- **THEN** both the DOM chrome and the cached Canvas 2D token palette reflect the overridden token values without per-frame style recomputation

### Requirement: Dual-Mode Large Tactical Map with Clearance Header and Interactive Legend
Pressing `[M]` while playing (with no blocking modal open) SHALL toggle the Large Tactical Map supporting both **Full Panel** and **Transparent Overlay** (Diablo-style translucent view) display modes, pan and zoom controls, a Sector & Zone header with Clearance progress, an interactive Legend that filters marker categories on/off, and clickable custom waypoint pin placement and clearing on revealed walkable cells.

#### Scenario: Toggle between full panel and transparent overlay modes
- **WHEN** the Large Tactical Map is open and the player toggles the display mode control
- **THEN** the overlay switches between `panel` mode and `transparent` (Diablo-style translucent) mode while preserving current pan, zoom, and active waypoint state, and gameplay continues unpaused

#### Scenario: Sector header displays zone name and clearance progress
- **WHEN** the Large Tactical Map is rendered with `place` and `sectorClearance` (or room visit counts) in `HudState`
- **THEN** the header displays the active Sector & Zone name alongside the live Clearance progress percentage (or visited/total rooms in hub scenes)

#### Scenario: Interactive legend toggles marker category visibility
- **WHEN** the player activates a category toggle button in the Large Tactical Map legend
- **THEN** that category's `aria-pressed` state flips and markers of that category are hidden from (or restored to) the map canvas on the next redraw

#### Scenario: Clicking a revealed walkable cell places or clears a custom waypoint pin
- **WHEN** the player clicks a revealed floor hex on the Large Tactical Map
- **THEN** a glowing custom waypoint pin is placed at that hex center; clicking the same hex again or pressing Clear (`Delete`/`Backspace`/`CLR WPT`) removes the custom pin, while clicking unrevealed fog or wall tiles does nothing

### Requirement: Unified Waypoint Guidance, Rim Chevron, Distance Readout, and Auto-Arrival
The map system SHALL resolve an active waypoint (custom player pin taking priority over an active objective/exit beacon), render its pin on both the Large Tactical Map and Corner Minimap, render a live directional rim chevron plus distance readout (e.g. `42 m`) on the Corner Minimap whenever the active waypoint lies outside the radar viewport, and automatically clear a custom waypoint pin when the player comes within `3.5 m`. A pin selected for TRAVEL SHALL instead use the movement arrival radius of `0.45 m`.

#### Scenario: Off-radar active waypoint displays rim directional chevron and distance readout
- **WHEN** an active waypoint (custom pin or open exit beacon) is `42 m` away and outside the corner minimap's visible radius
- **THEN** a directional compass chevron renders on the minimap rim at the waypoint's bearing and the distance readout displays `42 m`

#### Scenario: Custom waypoint pin auto-clears within 3.5 metres
- **WHEN** a custom player waypoint pin is active without a travel order and the player moves to within `3.5 m` (Euclidean distance `<= 3.5`) of the pin
- **THEN** the custom waypoint pin is automatically cleared on the next HUD update and its rim chevron and pin marker disappear

#### Scenario: Custom pin takes priority over objective beacon without clearing the beacon
- **WHEN** an exit/objective beacon is active and the player places a custom waypoint pin
- **THEN** the custom pin becomes the primary active waypoint for distance readout and arrival clearing, and once the custom pin is cleared, guidance falls back to the active objective/exit beacon

### Requirement: Expandable Marker Provider Registry
The map system SHALL expose `registerMapMarkerProvider(provider)` returning an unregister function so external systems (such as bounties, shrines, quests, or co-op pings) can supply typed markers to both the Corner Minimap and Large Tactical Map without modifying core map code, respecting fog-of-war visibility modes (`visible`, `revealed`, `always`), legend category filters, and fault isolation.

#### Scenario: Registered marker provider renders on both maps and unregisters cleanly
- **WHEN** an external system calls `const dispose = registerMapMarkerProvider(provider)` returning a marker in a revealed cell
- **THEN** the marker appears on both the Corner Minimap and Large Tactical Map, its category is listed in the interactive Legend, and calling `dispose()` removes its markers and legend entry cleanly

#### Scenario: Provider markers obey fog-of-war visibility and error isolation
- **WHEN** one registered provider returns a marker with `visibility: 'visible'` in an unrevealed cell and another provider throws an exception
- **THEN** the unrevealed marker is suppressed, the throwing provider is safely skipped, and all other map layers and valid providers continue rendering within the 20 Hz redraw budget (under 1.5 ms average per redraw)
