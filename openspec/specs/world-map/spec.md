# world-map Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: World sector atlas
The N key (while playing, with no inventory, settings or debug view open) SHALL toggle a world atlas dialog; Escape or its CLOSE button closes it. The atlas SHALL list the 5 installments in columns, each with its Outpost hub node followed by its zone nodes (3 zones per installment, plus the finale zone in installment V), 16 zones and 5 hubs in all.

#### Scenario: Open and close
- **WHEN** the player presses N while playing and then Escape
- **THEN** the atlas opens, then closes, and the game is not paused

#### Scenario: Not while another overlay is open
- **WHEN** the inventory or the debug view is open and N is pressed
- **THEN** the atlas does not open

#### Scenario: Node count
- **WHEN** the atlas is opened
- **THEN** it shows 5 hub nodes and 16 zone nodes

### Requirement: Node content
Each zone node SHALL show a swatch of the tileset's primary accent, its label, a tag (FINALE for the finale, HIGH-KEY for white-mode tilesets, otherwise NOIR) and a sub line with the zone boss name and floor mode. Each hub node SHALL show its label and the tileset id. The node of the active tileset, or of the hub when the scene is the hub with no tileset forced, SHALL be marked active.

#### Scenario: Finale tag
- **WHEN** the finale zone node is rendered
- **THEN** its tag reads FINALE

#### Scenario: Active node
- **WHEN** the page URL forces `tileset=white_void`
- **THEN** only the white_void node is marked active

### Requirement: One-click deployment
Activating a node SHALL play the click sound and reload the page with the `scene` and `tileset` query parameters set: `hub` for a hub node; `tenement` for installment I, `foundry` for II and `stacks` for III to V for a zone node. Other query parameters SHALL be kept.

#### Scenario: Deploy a foundry zone
- **WHEN** the node of an installment II zone is activated
- **THEN** the URL gets scene=foundry and that zone's tileset id

#### Scenario: Deploy a hub
- **WHEN** a hub node is activated
- **THEN** the URL gets scene=hub and the hub's tileset id

### Requirement: Local map
The M key SHALL toggle the expanded minimap (480 by 480 px) over the always-on 176 px radar. Fog of war SHALL reveal cells within 15 hexes of the player incrementally and keep them revealed.

#### Scenario: Expand
- **WHEN** M is pressed while playing
- **THEN** the minimap switches between 176 and 480 px

#### Scenario: Explored stays drawn
- **WHEN** the player walks away from a revealed cell
- **THEN** the cell stays on the map
