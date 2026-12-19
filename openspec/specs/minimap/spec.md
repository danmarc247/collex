# minimap Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Radar and overlay modes
The minimap SHALL be a canvas in the top right zone, 176 px square at 3.4 px per metre as a circular radar, and 480 px square at 2.2 px per metre as a translucent overlay; it SHALL rotate with the camera azimuth so that up is the camera's forward direction and stay centred on the player.

#### Scenario: Radar
- **WHEN** the HUD starts
- **THEN** the minimap is 176 x 176 px, clipped to a circle of radius 72 px (half minus 16)

#### Scenario: Overlay
- **WHEN** the map is expanded
- **THEN** the canvas is 480 x 480 px, the clip is a square inset by 8 px and the fill is black at 0.52 alpha

### Requirement: Toggling the overlay
Pressing M SHALL toggle the overlay while the flow state is playing and no inventory, settings, world map or debug atlas is open; a click on the minimap SHALL toggle it too. The player SHALL keep moving and fighting while it is open.

#### Scenario: M in play
- **WHEN** M is pressed during play with no panel open
- **THEN** the overlay opens and the coordinate readout changes to "TACTICAL MAP // HEX c,r · [M] CLOSE"

#### Scenario: M with inventory open
- **WHEN** M is pressed while the inventory is open
- **THEN** nothing toggles

### Requirement: Fog of war
Zone levels SHALL start unexplored: a cell becomes explored when its column and row offset from the player's hex lie within 15 cells (dc squared plus dr squared at most 225, measured in grid indices), and only explored floor and wall cells SHALL be drawn, floor in #242a34 and wall in #7e8a9c; the reveal SHALL run only when the player enters a new hex.

#### Scenario: Walking
- **WHEN** the player enters a hex whose 15 cell neighbourhood holds 40 unexplored floor hexes
- **THEN** those 40 hexes are painted once into the cached map and stay painted

#### Scenario: Standing
- **WHEN** the player stays in the same hex
- **THEN** no cells are revealed and no hex is traced

### Requirement: Small maps are fully revealed
A level whose width and height are both at most 44 cells (the hub and the reference scene) SHALL be revealed completely when it loads; a new level SHALL reset exploration, and the cache SHALL be rebuilt when the map revision or size changes.

#### Scenario: Hub
- **WHEN** the hub loads on a 40 x 40 map
- **THEN** all floor and wall hexes are drawn before the first frame of play

#### Scenario: Large level
- **WHEN** a 120 x 120 zone loads
- **THEN** exploration starts empty and the cache resolution is 2 px per metre (4 for maps up to 96 cells)

### Requirement: Markers
The minimap SHALL show awake enemies (red triangle), awake elites (orange diamond with white outline), drops (white dot), stations (cyan square) and the exit (cyan circle with cross, only once the exit is open), for enemies and drops within 26 m of the player; stations and the exit SHALL be listed without that range limit but clip to the radar circle (or square in overlay). In the decayed interface text marks replace the shapes.

#### Scenario: Range
- **WHEN** an awake enemy is 30 m away
- **THEN** it has no dot

#### Scenario: Closed exit
- **WHEN** the exit is not open
- **THEN** no exit marker or pointer is drawn

### Requirement: Field-of-view cone and heading
The player SHALL be drawn as a white dot with a heading line of 11 px and a translucent cyan cone of half-angle 0.45 rad and length 28 px in the radar (36 px in the overlay); the radar border SHALL show a red heading arc of 0.64 rad.

#### Scenario: Turning
- **WHEN** the player faces east on an unrotated camera
- **THEN** the cone and heading line point right

#### Scenario: Camera turn
- **WHEN** the camera azimuth changes by 90 degrees
- **THEN** the map and the cone rotate with it

### Requirement: Exit pointer
In the radar mode only, when the open exit lies beyond the radar circle, a cyan 3.2 px dot SHALL appear on the rim in the direction of the exit.

#### Scenario: Exit far away
- **WHEN** the exit is open and 100 m away
- **THEN** a beacon dot sits on the rim toward it

#### Scenario: Exit inside
- **WHEN** the exit is inside the radar circle
- **THEN** its symbol is drawn at its place and no rim beacon appears

### Requirement: Dial and readout
The radar SHALL be framed by an outer ring, 60 ticks (major every 15 in red, mid every 5) and the letters N, E, S, W; a text line below SHALL show "HEX col,row · [M]" for the player's hex cell, updated with each redraw; redraws SHALL run at most every 45 ms unless the map changed.

#### Scenario: Readout
- **WHEN** the player stands in hex column 12, row 7
- **THEN** the line reads "HEX 12,7 · [M]"

#### Scenario: Throttle
- **WHEN** two frames arrive 16 ms apart with an unchanged map
- **THEN** the second frame does not redraw
