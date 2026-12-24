# camera-controls Specification

## Purpose

Where the camera stands and how the player turns and zooms it.

## Requirements

### Requirement: Camera frame and defaults
The play camera SHALL be a perspective camera looking down at the follow point from a high angle. Its defaults SHALL be: vertical field of view 46 degrees, pitch 50 degrees above the horizon, azimuth 45 degrees, distance 15.5 m, near plane 0.5 m and far plane 220 m, looking at a point 0.9 m above the ground at the follow point.

#### Scenario: Default placement
- **WHEN** the camera is created and snapped to the point (10, 10)
- **THEN** its position is (17.05, 11.87, 17.05) plus or minus 0.02 and it looks at (10, 0.9, 10)

#### Scenario: Aspect ratio follows the window
- **WHEN** the window is resized to 1600 by 900
- **THEN** the camera aspect is 1.778

#### Scenario: Snap in test mode
- **WHEN** any level is entered in test mode
- **THEN** the camera snaps to the start point without smoothing

#### Scenario: Look-at height
- **WHEN** the camera looks at a follow point at any pitch
- **THEN** the look-at point's y is 0.9

#### Reference: Camera frame and defaults

Camera placement: horizontal offset is distance times cos(pitch), height is distance times sin(pitch), and the offset direction is (sin azimuth, cos azimuth) from the follow point.

| Distance (m) | Camera height (m) at pitch 50 degrees | Horizontal offset (m) |
|---|---|---|
| 9 (closest) | 6.89 | 5.79 |
| 15.5 (default) | 11.87 | 9.96 |
| 25 (farthest) | 19.15 | 16.07 |

At the default azimuth 45 degrees the camera stands at the follow point plus (7.05, 11.87, 7.05) for distance 15.5 in world x, y and z.

The field of view lies in the 44 to 60 degree range of `GAME.md`.

### Requirement: Fly-by on entering a sector
When a sector is entered outside test mode the camera SHALL play a 2.0 s fly-by instead of snapping: it starts 15.5 m further out, with the focus 4.5 m east and 3.5 m north of the follow point, with its azimuth lowered by 0.52 rad (30 degrees), and settles onto the normal play view with a logarithmic ease-out. Hubs SHALL get a much shorter move of 0.65 s and the opening its own orbit (`map-arrivals`). Fixed views SHALL not fly by, and the fly-by SHALL never change the simulation.

#### Scenario: Fly-by length
- **WHEN** a sector is entered in a normal session
- **THEN** the camera is back on the play view after 2.0 s and its distance equals the zoom goal

#### Scenario: No fly-by in tests
- **WHEN** `?test=1` is active
- **THEN** the camera snaps and no fly-by plays

### Requirement: Rotation about the map
The player SHALL be able to circle the camera around the follow point with the camera-left and camera-right keys at 1.9 rad/s and by dragging sideways with the middle mouse button, 0.006 rad per pixel. Azimuth SHALL wrap modulo a full turn. The camera SHALL keep any pitch between 36 and 78 degrees. No key, button or stick changes the pitch. Rotation SHALL never change the simulation; only the screen-relative mapping of the move keys changes.

#### Scenario: Key rotation speed
- **WHEN** the camera-right key is held for 60 steps
- **THEN** the azimuth changed by 1.9 rad plus or minus 0.05

#### Scenario: Both keys cancel
- **WHEN** camera-left and camera-right are held together
- **THEN** the azimuth does not change

#### Scenario: Wrap
- **WHEN** the azimuth is 6.2 rad and a rotation of 0.2 rad is applied
- **THEN** the azimuth is 0.1168 rad (modulo 2 pi)

#### Scenario: Pitch clamp
- **WHEN** a pitch change of 2.0 rad is requested
- **THEN** the pitch is 78 degrees, and a change of minus 2.0 rad gives 36 degrees

#### Scenario: Move keys follow the screen
- **WHEN** the camera azimuth is 90 degrees and W is held
- **THEN** the player moves toward the top of the screen

#### Reference: Rotation about the map

At 1.9 rad/s the camera turns 0.0317 rad per step or 109 degrees per second, a full circle in 3.3 s.

| Held for | Key rotation (rotation speed 1.9 rad/s) |
|---|---|
| 0.25 s | 0.475 rad (27 degrees) |
| 0.5 s | 0.95 rad (54 degrees) |
| 1.0 s | 1.9 rad (109 degrees) |
| 3.31 s | 6.28 rad (a full circle) |

### Requirement: Zoom
The mouse wheel SHALL zoom in steps of 1.4 m of camera distance between 9 m and 25 m. A positive wheel step SHALL zoom out. The shown distance SHALL ease toward the goal with a time constant of 0.1 s.

| Wheel steps from 15.5 m | Goal distance (m) |
|---|---|
| +1 | 16.9 |
| +3 | 19.7 |
| +6 | 23.9 |
| +7 | 25.0 (25.3 clamped) |
| -3 | 11.3 |
| -4 | 9.9 |
| -5 | 9.0 (8.5 clamped) |

#### Scenario: Zoom out three steps
- **WHEN** the wheel is turned three steps outward from the default
- **THEN** the goal distance is 19.7 m and the shown distance reaches it within 0.5 s

#### Scenario: Clamp far
- **WHEN** the wheel is turned 20 steps outward
- **THEN** the distance stops at 25 m

#### Scenario: Clamp near
- **WHEN** the wheel is turned 20 steps inward
- **THEN** the distance stops at 9 m

#### Scenario: Easing
- **WHEN** the goal changes by 5 m
- **THEN** after 0.1 s the shown distance has covered about 63 percent of the change

### Requirement: Follow smoothing and aim lead
The camera SHALL follow the interpolated player position with exponential smoothing of 0.08 s (a share of 1 minus e to the minus dt over 0.08 of the gap per frame, about 19 percent per 1/60 s step). The aim lead SHALL be 0: the camera SHALL NOT lean toward the pointer. The lead mechanism (0.12 of the offset, each axis clamped to plus or minus 12 m) is kept in code behind the tuning value.

#### Scenario: Smoothing time
- **WHEN** the player teleports 10 m and the camera follows for 0.08 s
- **THEN** the camera has covered about 63 percent of the distance

#### Scenario: No lead
- **WHEN** the pointer's ground point is 30 m from the player
- **THEN** the camera focus is the player's position with no lean

#### Scenario: No lead in fixed views
- **WHEN** a named fixed camera is active
- **THEN** the aim lead does not apply

#### Scenario: Smoothing against the brief
- **WHEN** the smoothing time is read from the tuning table
- **THEN** it is 0.08 s, below the 0.1 to 0.2 s of `GAME.md`, a difference the owner chose for a crisp hero lock

### Requirement: Screen shake
Shake SHALL be a value from 0 to 1 that events add to (the sum never above 1). It SHALL decay by 8 times its value per second plus a constant 0.4 per second, and shift the camera and its look-at point sideways by value squared times 0.38 m, using fixed-frequency sine and cosine noise of the deterministic time. Shake SHALL be applied after smoothing, SHALL never change simulation state, and SHALL not be added when reduced motion is on.

#### Scenario: Offset size
- **WHEN** shake is 0.5
- **THEN** the camera offset is at most 0.095 m

#### Scenario: Shake decays
- **WHEN** shake is set to 1 and 0.5 s pass
- **THEN** the shake value is 0

#### Scenario: Added shake caps
- **WHEN** shake of 0.7 is added twice
- **THEN** the value is 1.0

#### Scenario: Reduced motion <!-- scenario-id: camera-controls-screen-shake-reduced-motion -->
- **WHEN** reduced motion is on and a barrel explodes
- **THEN** the camera offset stays 0

#### Scenario: Explosion shake
- **WHEN** an explosion event arrives with reduced motion off
- **THEN** 0.6 is added to the shake value

#### Scenario: Shake is presentation only
- **WHEN** the same action list runs with shake events being ignored by the camera
- **THEN** the simulation summaries are equal

#### Reference: Screen shake

| Shake value | Offset (m) | Time to decay to 0 from this value (s) |
|---|---|---|
| 1.00 | 0.380 | about 0.38 |
| 0.50 | 0.095 | about 0.30 |
| 0.25 | 0.024 | about 0.22 |

Shake and hit-stop per event live in one table (`FEEDBACK`, capability `feedback-effects`). The largest shake of a frame applies once.

| Event | Shake | Hit-stop (steps) |
|---|---|---|
| Hit on an ordinary enemy | 0.08 | 0 |
| Critical hit or hit on an elite | 0.22 | 2 |
| Ordinary kill | 0.16 | 0 |
| Player is hurt | 0.35 | 2 |
| Static detonation | 0.40 | 2 |
| Elite dies | 0.50 | 3 |
| Explosion | 0.60 | 3 |
| Boss dies | 0.85 | 4 |
| Player dies | 0.90 | 4 |

### Requirement: Named fixed cameras
The camera SHALL offer the named views hero, top, low and play. A fixed view SHALL ignore rotation, zoom, pitch input and aim lead until play is selected. Selecting play SHALL restore azimuth 45 degrees, pitch 50 degrees and distance 15.5 m and clear shake. Selecting a view SHALL place the camera at once without smoothing.

#### Scenario: Hero view
- **WHEN** the hero view is selected at the point (5, 5)
- **THEN** the camera distance is 15 m, pitch 56 degrees and azimuth 45 degrees

#### Scenario: Fixed ignores zoom
- **WHEN** the top view is active and the wheel is turned
- **THEN** the distance stays 24 m

#### Scenario: Play restores
- **WHEN** play is selected after the low view
- **THEN** azimuth, pitch and distance are 45 degrees, 50 degrees and 15.5 m

#### Scenario: Unknown view
- **WHEN** a camera name outside the list is requested through the test hook
- **THEN** the hook rejects with `unknown camera: <name>` and the camera is unchanged

#### Reference: Named fixed cameras

| View | Azimuth | Pitch | Distance (m) | Use |
|---|---|---|---|---|
| hero | 45 degrees | 56 degrees | 15 | character gallery shot |
| top | 0 degrees | 89 degrees | 24 | map overview and minimap checks |
| low | -36 degrees | 16 degrees | 9 | dramatic ground-level shot |
| play | 45 degrees | 50 degrees | 15.5 | follow camera |

### Requirement: Default input bindings
Input SHALL be a data table from action names to key codes and mouse buttons. The defaults SHALL be as listed. One action MAY have several codes; held means any code is down, pressed means any went down since the last frame ended.

#### Scenario: Letters and arrows are equal
- **WHEN** ArrowLeft is held
- **THEN** the left action is held

#### Scenario: Pressed lasts one frame
- **WHEN** Space goes down and the frame ends
- **THEN** the dodge action is pressed for that frame and not for the next

#### Scenario: Auto-repeat is ignored
- **WHEN** the browser sends repeated keydown events for a held key
- **THEN** pressed does not fire again

#### Scenario: Remapping
- **WHEN** a bindings table maps dodge to KeyV only
- **THEN** Space no longer dodges and V does

#### Scenario: Mouse buttons are codes
- **WHEN** the left mouse button goes down
- **THEN** the attack action is held until it goes up, even when the pointer leaves the canvas

#### Reference: Default input bindings

| Action | Default codes | Notes |
|---|---|---|
| Move up | W, ArrowUp | screen up on the ground |
| Move down | S, ArrowDown | |
| Move left | A, ArrowLeft | |
| Move right | D, ArrowRight | |
| Attack | left mouse button, J | held to chain |
| Dodge | Space | pressed |
| Stand still while attacking | Left Shift | held |
| Interact | F, E | pressed |
| Use stim | Q | pressed |
| Inventory | I | pressed; C opens the same sheet through the HUD |
| Rotate camera left | Z | held |
| Rotate camera right | X | held |
| Pause | Escape | pressed; closes a panel first |
| Attack on the spot | right mouse button | held |
| Orbit drag | middle mouse button plus horizontal movement | 0.006 rad per pixel |
| Zoom | wheel | sign of the delta |
| Aim | pointer position | ground point under the pointer |

### Requirement: Input hygiene
The input layer SHALL ignore key events from text fields, selects and text areas; SHALL release every held key when the window loses focus; SHALL stop the page from scrolling or moving focus on Space, Tab and the arrow keys while the canvas or the page body has focus; SHALL hide the browser context menu on the canvas; and SHALL prevent the page from scrolling on the wheel over the canvas.

#### Scenario: Typing does not move
- **WHEN** a text field has focus and W is typed
- **THEN** the up action is not held

#### Scenario: Blur releases
- **WHEN** D is held and the window loses focus
- **THEN** the right action is released

#### Scenario: No scroll on Space
- **WHEN** Space is pressed with the canvas focused
- **THEN** the default page action is prevented

#### Scenario: Right click is not a menu
- **WHEN** the right mouse button is pressed on the canvas
- **THEN** no context menu opens and the right button counts as held

### Requirement: Pointer aim on the ground
The aim point SHALL be the intersection of the ray through the pointer with the ground plane (y = 0). When the ray does not meet the ground (pointer above the horizon in a low view) the previous aim point SHALL stay. Without a pointer in use the aim point SHALL lie ahead of the player. The minimap SHALL rotate with the camera azimuth so that screen up stays up.

#### Scenario: Centre of the screen
- **WHEN** the pointer is at the centre of the canvas with the default camera following a player at (10, 10)
- **THEN** the aim point lies within 1.5 m of the point where the look-at ray meets the ground, which is the player position shifted toward the camera's view direction by 0.9 m divided by tan(50 degrees)

#### Scenario: Sky keeps the old aim
- **WHEN** the pointer is above the horizon in the low view
- **THEN** the aim point is the previous one

#### Scenario: Minimap rotation
- **WHEN** the azimuth changes by 90 degrees
- **THEN** the minimap rotates by the same angle

#### Scenario: Outside the canvas
- **WHEN** the pointer leaves the canvas and the right stick rests
- **THEN** the pointer is flagged as outside and the aim point lies 6 m ahead of the player in the direction he faces

#### Scenario: Gamepad in hand
- **WHEN** the player moves or attacks with the gamepad while the mouse rests over the canvas
- **THEN** the aim point lies 6 m ahead of the player until the right stick is deflected or the mouse is moved or clicked
