# minimap Specification

## Purpose

Help players orient themselves with the corner radar and the tactical map overlay: explored ground, markers, waypoints and the way to the objective. The sector atlas is specified in `world-sector-atlas`.

## Requirements

### Requirement: Radar and overlay modes
The circular corner radar SHALL centre on the player and rotate with the camera. Its `[+]` and `[-]` controls SHALL step through 1.5, 2.4 and 3.6 pixels per metre and redraw the radar at once. The tactical overlay SHALL stay north-up.

#### Scenario: Radar
- **WHEN** the HUD starts
- **THEN** the radar uses 2.4 pixels per metre with a ring inset of 16 CSS pixels

#### Scenario: Radar zoom

- **WHEN** the player activates `[+]` or `[-]` on the corner radar
- **THEN** the scale moves one step within 1.5, 2.4 and 3.6 pixels per metre, stops at either end, and the visible range changes with it

### Requirement: Toggling the overlay

While the flow state is playing, M or a click on the radar SHALL toggle the overlay. When another panel is open, the overlay SHALL replace it. The simulation SHALL keep running while the overlay is open, but the HUD captures movement and attacks, so the player stands still.

#### Scenario: M in play

- **WHEN** M is pressed during play with no panel open
- **THEN** the overlay opens with the hex coordinates and room count

#### Scenario: M with inventory open

- **WHEN** M is pressed while the inventory is open
- **THEN** the inventory closes and the overlay opens in its place

### Requirement: Exploration cache
The HUD SHALL keep explored terrain until the level changes and rebuild the cache when the map revision or size changes.

#### Scenario: Standing
- **WHEN** the player stays in the same hex
- **THEN** no new line-of-sight calculation runs

### Requirement: Small maps are fully revealed
A level whose width and height are both at most 44 cells (the hub and the reference scene) SHALL be fully remembered when it loads; a new level SHALL reset exploration, and the cache SHALL be rebuilt when the map revision or size changes.

#### Scenario: Hub
- **WHEN** the hub loads on a 40 x 40 map
- **THEN** all floor and wall hexes are drawn before the first frame of play

#### Scenario: Large level
- **WHEN** a 120 x 120 zone loads
- **THEN** exploration starts empty and the cache resolution is 8 px per metre (5 when either dimension exceeds 120 cells)

### Requirement: Closed exits
The map SHALL withhold exit guidance until the exit opens.

#### Scenario: Closed exit
- **WHEN** the exit is closed
- **THEN** no exit pointer is drawn

### Requirement: Field-of-view cone and heading
The radar SHALL draw a translucent heading cone with a half-angle of 0.45 radians and rotate the cardinal letters with the camera.

#### Scenario: Turning
- **WHEN** the player faces east on an unrotated camera
- **THEN** the cone points right

### Requirement: Skinnable map colours

The radar frame, disc, heading cone and waypoint SHALL take their colours from the `--map-*` CSS tokens. The canvas palette SHALL be cached and SHALL NOT read styles every frame.

#### Scenario: Token override

- **WHEN** `--map-frame-border`, `--map-disc-bg` or `--map-waypoint-color` is overridden on the HUD root
- **THEN** the page elements and the cached canvas palette both use the new values

### Requirement: Guidance priority and rim pointer

A custom waypoint SHALL take priority over a provider objective, which in turn takes priority over an open exit. A target beyond the radar SHALL have a chevron on the rim at its bearing and its distance in metres. Placing a pin SHALL NOT remove the objective behind it.

#### Scenario: Exit far away

- **WHEN** the open exit is beyond the radar with no other guidance active
- **THEN** a rim chevron points toward it

#### Scenario: Distance

- **WHEN** the active target is 42 m away and beyond the radar
- **THEN** the readout shows `42 m`

#### Scenario: Pin over objective

- **WHEN** an objective is active and the player places and later clears a pin
- **THEN** guidance follows the pin first and then the objective again

### Requirement: Dial and readout
The radar SHALL show the player’s hex, heading and visited room count.

#### Scenario: Readout
- **WHEN** the player stands in hex column 12, row 7
- **THEN** the coordinate line reads "HEX 012·007"

### Requirement: Classic fog of war
The radar and the overlay SHALL show three states per hex: never seen, pure black with nothing drawn; seen before but not in view, terrain, walls, stations, exits and crates dimmed and desaturated with no enemies, packs or drops; in view, full brightness with markers appropriate to each map. In view means hex line of sight from the player within 15 hexes, walls blocking, recomputed only when the player enters a new hex. Seen cells are HUD memory, reset per level.

#### Scenario: A wall hides what is behind it
- **WHEN** a wall hex lies between the player and a floor hex 4 hexes away on a straight hex line, and no other line passes
- **THEN** that floor hex is not in view and stays never seen

#### Scenario: Enemy in a remembered cell is not drawn
- **WHEN** an awake enemy stands in a cell seen before but not in view now
- **THEN** no enemy icon is drawn there on the radar or the overlay

#### Scenario: Re-entering restores full brightness
- **WHEN** the player walks back into line of sight of a remembered cell
- **THEN** that cell is drawn in the bright look again and its enemies are shown on the radar only

#### Scenario: Soft edge
- **WHEN** reduced motion is off and the quality tier is not minimal
- **THEN** cells in view next to cells out of view are drawn at half opacity; with reduced motion on they are drawn at full opacity

#### Scenario: Recompute per hex
- **WHEN** 30 store updates arrive while the player stays in one hex
- **THEN** the line of sight is computed at most once

### Requirement: Read-only feed
The minimap SHALL draw only from the HUD store. Each rendered frame the game SHALL copy into it the level rooms (cell rectangles, kind, anchor flag), standing loot crates, elites and the boss once seen, and the centre and size of every awake pack. Viewing the map or placing and clearing pins SHALL NOT send commands. Starting travel requires a separate action.

#### Scenario: Seen elite stays listed
- **WHEN** an elite comes within 26 m of the player and the player then walks 60 m away
- **THEN** the feed still lists that elite at its current position until it dies or the level changes, and the minimap draws it only while its cell is in view

#### Scenario: Pack centre
- **WHEN** a pack of 3 awake enemies stands at x 10, 12 and 14 on z 40
- **THEN** the feed lists one pack at x 12, z 40 with size 3

#### Scenario: Waypoint writes nothing
- **WHEN** the player sets and clears a waypoint
- **THEN** no command, flow or station intent is sent and the simulation snapshot is unchanged

### Requirement: Distinct icon shapes
Each marker kind SHALL have its own shape: enemy filled triangle, elite hollow diamond with a dot, boss reticle ring with four ticks, drop dot, crate crossed square, station ring with a dot, NPC filled dot in a ring, exit square with an up arrow, anchor room crosshair, waypoint four corner brackets. On the radar, all live enemies including elites and the boss SHALL show their icon, awake or asleep, while their cell is in view. At decay above 0.8 the five existing kinds keep their text marks.

#### Scenario: Shapes differ
- **WHEN** each of the 10 icon kinds is drawn alone on a 24 by 24 px canvas
- **THEN** no two of the 10 pixel masks are equal

#### Scenario: NPC and station
- **WHEN** the hub is shown with the merchant 5 m and the vending machine 6 m from the player
- **THEN** the merchant is drawn with the NPC icon and the vending machine with the station icon

### Requirement: Visited rooms
A room SHALL count as visited once the player's hex lies inside its cell rectangle, until the level changes. Revealed floor of visited rooms and floor within 3 hexes of the player's path SHALL be drawn solid; revealed floor seen only SHALL be drawn dark with a dot on each hex centre.

#### Scenario: Entering a room
- **WHEN** the player walks from room 0 into room 4
- **THEN** both rooms are in the visited set and the readout shows 2 of the level's non-corridor rooms as visited

#### Scenario: New level clears visits
- **WHEN** the map revision changes
- **THEN** the visited set holds only the room the player stands in

### Requirement: Pack pings
For each awake pack whose centre is in view now or was seen in view while awake this level, and lies outside the radar radius and within 80 m, the radar SHALL draw an outward chevron on its rim at the pack's bearing. Opacity SHALL fall linearly from 1.0 at the radar radius to 0.2 at 80 m. At most 8 pings SHALL be drawn, nearest first.

#### Scenario: Bearing
- **WHEN** the camera azimuth is 0 and an awake pack's centre is 40 m due east of the player
- **THEN** a ping is drawn at rim angle 0 rad (3 o'clock)

#### Scenario: Fade
- **WHEN** the radar radius covers 21.2 m and a pack is 50.6 m away
- **THEN** its ping opacity is 0.6 within 0.01

#### Scenario: Never seen pack stays hidden
- **WHEN** an awake pack 40 m away has never stood in a cell in view
- **THEN** no ping is drawn for it

#### Scenario: Too far or inside
- **WHEN** one pack is 90 m away and another 10 m away
- **THEN** neither gets a ping; the near one is drawn as enemy icons

### Requirement: Full-map overlay
M SHALL toggle a centred north-up overlay of min(60 % of window width, window height - 120 px), clamped to 200..720 px, moving no other HUD element. It SHALL have 4 zoom steps (1, 2, 4, 8 times the fit-to-map scale; a new Zone opens at step 2 around the player, an outpost whole at step 1; then the last used in that place) set by wheel, +, - and buttons; drag to pan; arrows pan one eighth of the view while it has focus; Home recentres; a legend of non-hostile icons; Escape closes it.

#### Scenario: First view of a place
- **WHEN** the player enters an outpost and opens the map, whatever step the last Zone was left at
- **THEN** the whole outpost is in view, centred, at step 1; in a Zone the map opens at step 2 around the player

#### Scenario: Zoom steps
- **WHEN** the overlay is at step 1 and + is pressed 5 times
- **THEN** the step goes 2, 3, 4 and stays 4; - pressed 5 times returns it to 1

#### Scenario: Wheel zoom keeps the point under the cursor
- **WHEN** the wheel zooms in from step 1 to 2 with the cursor over world point x 30, z 20
- **THEN** that world point is under the cursor within 1 px afterwards

#### Scenario: Drag pans, small move clicks
- **WHEN** the pointer goes down and up 3 px apart, then down and up 40 px apart
- **THEN** the first sets a waypoint and the second pans the view by 40 px and sets none

#### Scenario: Small window
- **WHEN** the window is 640 by 360 px
- **THEN** the overlay map is 240 px square, the legend is visible and the corner radar keeps its position

### Requirement: Overlay display modes, header and legend filter

The overlay SHALL offer a full panel and a transparent display mode; switching SHALL keep pan, zoom and waypoint, and play continues in both. Its header SHALL show the Sector and Zone name with the clearance percentage, or visited of total rooms in an Outpost. Each legend category SHALL be a toggle that hides or shows its markers and reports its state through `aria-pressed`.

#### Scenario: Switch the display mode

- **WHEN** the overlay is open and the player switches the display mode
- **THEN** it changes between `panel` and `transparent` with the same pan, zoom and waypoint, and the game is not paused

#### Scenario: Header

- **WHEN** the overlay is shown in a combat Zone
- **THEN** the header names the Sector and Zone and shows the live clearance percentage

#### Scenario: Filter a category

- **WHEN** the player activates a legend category
- **THEN** its `aria-pressed` state flips and its markers are hidden or restored on the next redraw

### Requirement: Marker providers

`registerMapMarkerProvider(provider)` SHALL let other systems supply typed markers to the radar and the overlay and SHALL return a function that unregisters them. Markers SHALL follow their visibility mode (`visible`, `revealed` or `always`) and the legend filter. A provider that throws SHALL be skipped without affecting other markers.

#### Scenario: Register and unregister

- **WHEN** a provider returns a marker in a revealed cell and is later disposed
- **THEN** the marker and its legend category appear on both maps and then disappear

#### Scenario: Hidden cell and failing provider

- **WHEN** one provider returns a `visible` marker in an unrevealed cell and another throws
- **THEN** the first marker is not drawn, the failing provider is skipped and all other markers are drawn

### Requirement: Waypoint
A click or focused Enter at view centre SHALL pin only revealed floor hexes, snapping to their centres. The waypoint SHALL show on the overlay and the radar; outside the radar radius a hollow arrow on the rim SHALL point at it. It SHALL clear when the player comes within 3.5 m for an ordinary pin or the movement arrival radius of 0.45 m for a travel destination, on Delete, Backspace or the clear button, on a click on the same hex, and on a level change.

#### Scenario: Snap to hex
- **WHEN** the player clicks world point x 30.2, z 20.1 on revealed floor
- **THEN** the waypoint is at the centre of hex worldToHex(30.2, 20.1)

#### Scenario: Rim pointer
- **WHEN** the camera azimuth is 0 and the waypoint is 30 m due south of the player
- **THEN** the rim arrow is at rim angle pi/2 rad (6 o'clock)

#### Scenario: Reached
- **WHEN** the player comes within 3.5 m of a pin that has no travel order
- **THEN** the waypoint is cleared on both maps

#### Scenario: Unrevealed hex
- **WHEN** the player clicks a hex the fog has not revealed
- **THEN** no waypoint is set

### Requirement: Radar look
The radar SHALL be a 1 px ring with 60 hairline ticks, cardinal letters that rotate with the camera, a vector trail through the player's last 16 positions sampled every 0.75 m of travel, and a tabular readout of hex column and row, heading in degrees and rooms visited. No glow border and no filled backdrop disc beyond 80 % black. Reduced motion SHALL stop ping and waypoint pulsing; canvas text SHALL scale with the text size setting.

#### Scenario: Trail sampling
- **WHEN** the player walks 20 m in a straight line
- **THEN** the trail holds 16 points spaced 0.75 m apart, newest at the player

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and two radar frames 250 ms apart are drawn with nothing moving
- **THEN** the two frames are pixel-identical

#### Scenario: Text size
- **WHEN** the text size setting is 1.5
- **THEN** the readout font size is 1.5 times its size at 1

### Requirement: Redraw budget
The radar and the overlay's dynamic layer SHALL redraw at most 20 times per second. The fog layer SHALL be repainted only for newly revealed or newly visited cells, and the overlay map layer only when the fog, visited rooms, zoom, pan or size change. One radar redraw SHALL take under 1 ms on a desktop machine.

#### Scenario: Throttle
- **WHEN** the store updates 60 times in one second with the player moving
- **THEN** the radar redraws at most 20 times

#### Scenario: Static layer untouched while standing
- **WHEN** the overlay is open and 30 store updates arrive with the player standing still and no zoom or pan
- **THEN** the overlay map layer is redrawn 0 times

### Requirement: Enemy positions only on radar
The radar SHALL draw living enemies within visible cells whether idle or awake and retain special last-hostile guidance. The full map SHALL omit ordinary enemies, elites, bosses, packs and stragglers at every zoom.

#### Scenario: Idle enemy in view
- **WHEN** an idle enemy enters view before aggro
- **THEN** it appears on the radar and disappears after death

#### Scenario: Planning without hostile positions
- **WHEN** the player opens the full map with enemies, packs and stragglers present
- **THEN** no hostile marks or counts appear and the player can still navigate

### Requirement: Last hostile route on the radar
During campaign cleanup the corner radar SHALL show a short path over revealed floor toward the nearest reachable survivor by walk distance when the player has no custom waypoint. The path SHALL disappear after clearing the floor and SHALL never appear on the full map.

#### Scenario: A wall hides the nearest survivor
- **WHEN** up to five enemies are left beyond a wall
- **THEN** the radar path follows the walkable route toward the closest survivor by path cost and clears when no enemies remain

#### Scenario: Radar guidance yields to pins
- **WHEN** a player sets a waypoint during cleanup
- **THEN** the custom route replaces the enemy route and the full map never draws the hostile path
