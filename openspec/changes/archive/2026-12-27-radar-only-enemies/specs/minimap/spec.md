## MODIFIED Requirements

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

### Requirement: Distinct icon shapes
Each marker kind SHALL have its own shape: enemy filled triangle, elite hollow diamond with a dot, boss reticle ring with four ticks, drop dot, crate crossed square, station ring with a dot, NPC filled dot in a ring, exit square with an up arrow, anchor room crosshair, waypoint four corner brackets. On the radar, all live enemies including elites and the boss SHALL show their icon, awake or asleep, while their cell is in view. At decay above 0.8 the five existing kinds keep their text marks.

#### Scenario: Shapes differ
- **WHEN** each of the 10 icon kinds is drawn alone on a 24 by 24 px canvas
- **THEN** no two of the 10 pixel masks are equal

#### Scenario: NPC and station
- **WHEN** the hub is shown with the merchant 5 m and the vending machine 6 m from the player
- **THEN** the merchant is drawn with the NPC icon and the vending machine with the station icon

### Requirement: Full-map overlay
M SHALL toggle a centred north-up overlay of min(60 % of window width, window height - 120 px), clamped to 200..720 px, moving no other HUD element. It SHALL have 4 zoom steps (1, 2, 4, 8 times the fit-to-map scale; step 3 first, then the last used) set by wheel, +, - and buttons; drag to pan; arrows pan one eighth of the view while it has focus; Home recentres; a legend of non-hostile icons; Escape closes it.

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


## ADDED Requirements

### Requirement: Enemy positions only on radar
The radar SHALL draw living enemies within visible cells whether idle or awake and retain special last-hostile guidance. The full map SHALL omit ordinary enemies, elites, bosses, packs and stragglers at every zoom.

#### Scenario: Idle enemy in view
- **WHEN** an idle enemy enters view before aggro
- **THEN** it appears on the radar and disappears after death

#### Scenario: Planning without hostile positions
- **WHEN** the player opens the full map with enemies, packs and stragglers present
- **THEN** no hostile marks or counts appear and the player can still navigate
