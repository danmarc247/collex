## ADDED Requirements

### Requirement: Navigation map triad structure
The HUD SHALL expose three coordinated navigation scales: an always-on circular radar in the top-right corner, a `[M]` Local Fog-of-War Hex Map overlay, and a `[N]` World Sector Atlas modal. Both overlays SHALL read HUD store and registry data only and SHALL NEVER mutate simulation state.

#### Scenario: Mutual exclusion between M and N overlays
- **WHEN** `[M]` opens the Local Map and the player then presses `N`, or `[N]` opens the World Sector Atlas and the player presses `M`
- **THEN** at most one map overlay is open at a time, and pressing `Escape` closes the active overlay without pausing the game

#### Scenario: Quick trigger from minimap to World Sector Atlas
- **WHEN** the player activates the `[ATLAS N]` button in the minimap or Local Map header while playing
- **THEN** the World Sector Atlas opens and captures keyboard focus cleanly

### Requirement: Five sectors, five outposts, and sixteen zones
The World Sector Atlas (`[N]`) SHALL render 5 Sector columns (`SECTORS` I through V), each containing its Outpost hub node followed by its combat Zone nodes (3 Zones per Sector plus 1 Finale Zone in Sector V), totaling 5 Outpost nodes and 16 Zone nodes.

#### Scenario: Complete node census
- **WHEN** the World Sector Atlas opens
- **THEN** the grid contains exactly 5 Sector sections, 5 Outpost hub buttons, and 16 Zone buttons

#### Scenario: Zone and Outpost card telemetry
- **WHEN** any Zone node and Outpost node are inspected in the atlas DOM
- **THEN** each Zone node displays a primary accent swatch matching `TILESETS[id].primaryAccent`, its label, a `FINALE` / `HIGH-KEY` / `NOIR` tag, and its Sector Boss name and floor mode; each Outpost node displays `◇ HUB`, its label, and its tileset id

### Requirement: Active sector beacon and legend
The atlas SHALL display a triad legend (`● ACTIVE SECTOR`, `◇ OUTPOST HUB`, `■ COMBAT ZONE`, `◆ SECTOR BOSS`) and SHALL mark exactly the active tileset node (or the Sector I Outpost when in the hub without a `?tileset=` override) with `is-active`.

#### Scenario: Active zone via URL parameter
- **WHEN** the page is loaded with `?tileset=polarized_prism` and `[N]` is opened
- **THEN** only the `polarized_prism` node carries the `is-active` class

### Requirement: One-click sector deployment
Activating any Outpost or Zone node in the World Sector Atlas SHALL emit the `click` UI sound and navigate with updated `scene` and `tileset` query parameters (`hub` for Outpost nodes; `tenement` for Sector I, `foundry` for Sector II, and `stacks` for Sectors III–V), preserving unrelated URL parameters.

#### Scenario: Deploy to an Sector III zone
- **WHEN** an Sector III Zone node is activated while `?seed=7` is present in the URL
- **THEN** the deployment target sets `scene=stacks`, `tileset=<zone-id>`, and preserves `seed=7`

### Requirement: Triad input capture and dialog accessibility
While the World Sector Atlas is open, it SHALL present `role="dialog"` and `aria-modal="true"`, trap `Tab` focus inside its interactive nodes, and cause `hud.capturesInput()` to return `true` so combat actions do not fire behind the atlas.

#### Scenario: Input captured while atlas open
- **WHEN** the World Sector Atlas is open during active play
- **THEN** `hud.capturesInput()` is `true`, and activating `CLOSE [N / ESC]` or pressing `N` or `Escape` closes the dialog and restores `capturesInput()` to `false`
