# minimap Specification

## Purpose

Help players orient themselves using the radar and map overlay.

## Requirements

### Requirement: Radar and overlay modes
The circular corner radar SHALL centre on the player and rotate with the camera. Its zoom controls SHALL select 2.2, 3.4 or 5 pixels per metre. The tactical overlay SHALL stay north-up.

#### Scenario: Radar
- **WHEN** the HUD starts
- **THEN** the radar uses 3.4 pixels per metre with a ring inset of 16 CSS pixels

### Requirement: Toggling the overlay
Pressing M SHALL toggle the overlay while the flow state is playing and no inventory, settings, world map or debug atlas is open; a click on the minimap SHALL toggle it too. The player SHALL keep moving and fighting while it is open.

#### Scenario: M in play
- **WHEN** M is pressed during play with no panel open
- **THEN** the overlay opens with the hex coordinates and room count

#### Scenario: M with inventory open
- **WHEN** M is pressed while the inventory is open
- **THEN** nothing toggles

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
- **THEN** exploration starts empty and the cache resolution is 2 px per metre (4 for maps up to 96 cells)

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

### Requirement: Exit pointer
A custom waypoint SHALL take priority over a provider objective, which in turn takes priority over an open exit.

#### Scenario: Exit far away
- **WHEN** the open exit is beyond the radar with no other guidance active
- **THEN** a rim chevron points toward it

### Requirement: Dial and readout
The radar SHALL show the player’s hex, heading and visited room count.

#### Scenario: Readout
- **WHEN** the player stands in hex column 12, row 7
- **THEN** the coordinate line reads "HEX 012·007"

### Requirement: Classic fog of war
The radar and the overlay SHALL show three states per hex: never seen, pure black with nothing drawn; seen before but not in view, terrain, walls, stations, exits and crates dimmed and desaturated with no enemies, packs or drops; in view, full brightness with all markers. In view means hex line of sight from the player within 15 hexes, walls blocking, recomputed only when the player enters a new hex. Seen cells are HUD memory, reset per level.

#### Scenario: A wall hides what is behind it
- **WHEN** a wall hex lies between the player and a floor hex 4 hexes away on a straight hex line, and no other line passes
- **THEN** that floor hex is not in view and stays never seen

#### Scenario: Enemy in a remembered cell is not drawn
- **WHEN** an awake enemy stands in a cell seen before but not in view now
- **THEN** no enemy icon is drawn there on the radar or the overlay

#### Scenario: Re-entering restores full brightness
- **WHEN** the player walks back into line of sight of a remembered cell
- **THEN** that cell is drawn in the bright look again and its enemies are shown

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
Each marker kind SHALL have its own shape: enemy filled triangle, elite hollow diamond with a dot, boss reticle ring with four ticks, drop dot, crate crossed square, station ring with a dot, NPC filled dot in a ring, exit square with an up arrow, anchor room crosshair, waypoint four corner brackets. Elites and the boss SHALL show their icon, awake or asleep, while their cell is in view. At decay above 0.8 the five existing kinds keep their text marks.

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
M SHALL toggle a centred north-up overlay of min(60 % of window width, window height - 120 px), clamped to 200..720 px, moving no other HUD element. It SHALL have 4 zoom steps (1, 2, 4, 8 times the fit-to-map scale; step 3 first, then the last used) set by wheel, +, - and buttons; drag to pan; arrows pan one eighth of the view while it has focus; Home recentres; a legend of every icon; Escape closes it.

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

### Requirement: Waypoint
A click or focused Enter at view centre SHALL pin only revealed floor hexes, snapping to their centres. The waypoint SHALL show on the overlay and the radar; outside the radar radius a hollow arrow on the rim SHALL point at it. It SHALL clear when the player comes within 3.5 m for an ordinary pin or the movement arrival radius for a travel destination, on Delete, Backspace or the clear button, on a click on the same hex, and on a level change.

#### Scenario: Snap to hex
- **WHEN** the player clicks world point x 30.2, z 20.1 on revealed floor
- **THEN** the waypoint is at the centre of hex worldToHex(30.2, 20.1)

#### Scenario: Rim pointer
- **WHEN** the camera azimuth is 0 and the waypoint is 30 m due south of the player
- **THEN** the rim arrow is at rim angle pi/2 rad (6 o'clock)

#### Scenario: Reached
- **WHEN** the player comes within 1.0 m of the waypoint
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
