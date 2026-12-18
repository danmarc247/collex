## ADDED Requirements

### Requirement: Camera frame and defaults
The play camera SHALL be a perspective camera looking down at the follow point from a high angle. Its defaults SHALL be: vertical field of view 46 degrees, pitch 56 degrees above the horizon, azimuth 45 degrees, distance 21 m, near plane 0.5 m and far plane 220 m, looking at a point 0.9 m above the ground at the follow point.

Camera placement: horizontal offset is distance times cos(pitch), height is distance times sin(pitch), and the offset direction is (sin azimuth, cos azimuth) from the follow point.

| Distance (m) | Camera height (m) at pitch 56 degrees | Horizontal offset (m) |
|---|---|---|
| 11 (closest) | 9.12 | 6.15 |
| 21 (default) | 17.41 | 11.74 |
| 30 (farthest) | 24.87 | 16.78 |

At the default azimuth 45 degrees the camera stands at the follow point plus (8.30, 17.41, 8.30) for distance 21 in world x, y and z.

The field of view of 46 degrees is outside the 50 to 60 degree range of `GAME.md`; `design.md` lists the difference.

#### Scenario: Default placement
- **WHEN** the camera is created and snapped to the point (10, 10)
- **THEN** its position is (18.30, 17.41, 18.30) plus or minus 0.02 and it looks at (10, 0.9, 10)

#### Scenario: Aspect ratio follows the window
- **WHEN** the window is resized to 1600 by 900
- **THEN** the camera aspect is 1.778

#### Scenario: Snap on level change
- **WHEN** a level is entered
- **THEN** the camera snaps to the start point without smoothing

#### Scenario: Look-at height
- **WHEN** the camera looks at a follow point at any pitch
- **THEN** the look-at point's y is 0.9

### Requirement: Rotation about the map
The player SHALL be able to circle the camera around the follow point with the camera-left and camera-right keys at 1.9 rad/s (0.0317 rad per step, 109 degrees per second, a full circle in 3.3 s) and by dragging with the middle mouse button. Azimuth SHALL wrap modulo a full turn. The pitch SHALL stay between 38 and 80 degrees whenever the pitch input is used. Rotation SHALL never change the simulation; only the screen-relative mapping of the move keys changes.

| Held for | Key rotation (rotation speed 1.9 rad/s) |
|---|---|
| 0.25 s | 0.475 rad (27 degrees) |
| 0.5 s | 0.95 rad (54 degrees) |
| 1.0 s | 1.9 rad (109 degrees) |
| 3.31 s | 6.28 rad (a full circle) |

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
- **THEN** the pitch is 80 degrees, and a change of minus 2.0 rad gives 38 degrees

#### Scenario: Move keys follow the screen
- **WHEN** the camera azimuth is 90 degrees and W is held
- **THEN** the player moves toward the top of the screen

### Requirement: Zoom
The mouse wheel SHALL zoom in steps of 1.6 m of camera distance between 11 m and 30 m. A positive wheel step SHALL zoom out. The shown distance SHALL ease toward the goal with a time constant of 0.1 s.

| Wheel steps from 21 m | Goal distance (m) |
|---|---|
| +1 | 22.6 |
| +3 | 25.8 |
| +6 | 30.0 (30.6 clamped) |
| +7 | 30.0 |
| -3 | 16.2 |
| -6 | 11.4 |
| -7 | 11.0 (9.8 clamped) |

#### Scenario: Zoom out three steps
- **WHEN** the wheel is turned three steps outward from the default
- **THEN** the goal distance is 25.8 m and the shown distance reaches it within 0.5 s

#### Scenario: Clamp far
- **WHEN** the wheel is turned 20 steps outward
- **THEN** the distance stops at 30 m

#### Scenario: Clamp near
- **WHEN** the wheel is turned 20 steps inward
- **THEN** the distance stops at 11 m

#### Scenario: Easing
- **WHEN** the goal changes by 5 m
- **THEN** after 0.1 s the shown distance has covered about 63 percent of the change

### Requirement: Follow smoothing and aim lead
The camera SHALL follow the interpolated player position with exponential smoothing of 0.14 s (a share of 1 minus e to the minus dt over 0.14 of the gap per frame, about 11 percent per 1/60 s step). It SHALL also lean toward the pointer's ground point by 0.12 of the offset between the point and the player, each axis clamped to plus or minus 12 m, so the lead is at most 1.44 m.

| Aim offset (m) | Lead (m) |
|---|---|
| 0 | 0.00 |
| 5 | 0.60 |
| 12 | 1.44 |
| 30 | 1.44 |
| -8 | -0.96 |

#### Scenario: Smoothing time
- **WHEN** the player teleports 10 m and the camera follows for 0.14 s
- **THEN** the camera has covered about 63 percent of the distance

#### Scenario: Lead is capped
- **WHEN** the pointer's ground point is 30 m from the player
- **THEN** the camera focus leans by 1.44 m

#### Scenario: No lead in fixed views
- **WHEN** a named fixed camera is active
- **THEN** the aim lead does not apply

#### Scenario: Smoothing inside the limit
- **WHEN** the smoothing time is read from the tuning table
- **THEN** it is between 0.1 and 0.2 s as `GAME.md` requires

### Requirement: Screen shake
Shake SHALL be a value from 0 to 1 that events add to (the sum never above 1). It SHALL decay by 7 times its value per second plus a constant 0.4 per second, and shift the camera and its look-at point sideways by value squared times 0.45 m, using fixed-frequency sine and cosine noise of the deterministic time. Shake SHALL be applied after smoothing, SHALL never change simulation state, and SHALL be zero when reduced motion is on.

| Shake value | Offset (m) | Time to decay to 0 from this value (s) |
|---|---|---|
| 1.00 | 0.450 | about 0.40 |
| 0.50 | 0.113 | about 0.32 |
| 0.25 | 0.028 | about 0.22 |

Which events add shake, and how much, is an open number: the intended triggers are an enforcer slam or boss slam that hits the player, a barrel explosion, a Static Debt detonation and the player's death.

#### Scenario: Offset size
- **WHEN** shake is 0.5
- **THEN** the camera offset is at most 0.113 m

#### Scenario: Shake decays
- **WHEN** shake is set to 1 and 0.5 s pass
- **THEN** the shake value is 0

#### Scenario: Added shake caps
- **WHEN** shake of 0.7 is added twice
- **THEN** the value is 1.0

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and a barrel explodes
- **THEN** the camera offset stays 0

#### Scenario: Shake is presentation only
- **WHEN** the same action list runs with shake events being ignored by the camera
- **THEN** the simulation summaries are equal

### Requirement: Named fixed cameras
The camera SHALL offer the named views hero, top, low and play. A fixed view SHALL ignore rotation, zoom, pitch input and aim lead until play is selected. Selecting play SHALL restore azimuth 45 degrees, pitch 56 degrees and distance 21 m and clear shake. Selecting a view SHALL place the camera at once without smoothing.

| View | Azimuth | Pitch | Distance (m) | Use |
|---|---|---|---|---|
| hero | 45 degrees | 56 degrees | 15 | character gallery shot |
| top | 0 degrees | 89 degrees | 24 | map overview and minimap checks |
| low | -36 degrees | 16 degrees | 9 | dramatic ground-level shot |
| play | 45 degrees | 56 degrees | 21 | follow camera |

#### Scenario: Hero view
- **WHEN** the hero view is selected at the point (5, 5)
- **THEN** the camera distance is 15 m, pitch 56 degrees and azimuth 45 degrees

#### Scenario: Fixed ignores zoom
- **WHEN** the top view is active and the wheel is turned
- **THEN** the distance stays 24 m

#### Scenario: Play restores
- **WHEN** play is selected after the low view
- **THEN** azimuth, pitch and distance are 45 degrees, 56 degrees and 21 m

#### Scenario: Unknown view
- **WHEN** a camera name outside the list is requested through the test hook
- **THEN** the hook throws and the camera is unchanged

### Requirement: Default input bindings
Input SHALL be a data table from action names to key codes and mouse buttons. The defaults SHALL be as listed. One action MAY have several codes; held means any code is down, pressed means any went down since the last frame ended.

| Action | Default codes | Notes |
|---|---|---|
| Move up | W, ArrowUp | screen up on the ground |
| Move down | S, ArrowDown | |
| Move left | A, ArrowLeft | |
| Move right | D, ArrowRight | |
| Attack | left mouse button, J | held to chain |
| Dodge | Space, Left Shift | pressed |
| Interact | F, E | pressed |
| Use stim | Q | pressed |
| Inventory | I, Tab | pressed |
| Rotate camera left | Z | held |
| Rotate camera right | C | held |
| Pause | Escape | pressed; closes a panel first |
| Click-to-move | right mouse button | pressed, sets a goal at the pointer's ground point |
| Orbit drag | middle mouse button plus horizontal movement | pixels per frame |
| Zoom | wheel | sign of the delta |
| Aim | pointer position | ground point under the pointer |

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
- **THEN** no context menu opens and the click-to-move flag is set for that frame

### Requirement: Pointer aim on the ground
The aim point SHALL be the intersection of the ray through the pointer with the ground plane (y = 0). When the ray does not meet the ground (pointer above the horizon in a low view) the previous aim point SHALL stay. The minimap SHALL rotate with the camera azimuth so that screen up stays up.

#### Scenario: Centre of the screen
- **WHEN** the pointer is at the centre of the canvas with the default camera following a player at (10, 10)
- **THEN** the aim point lies within 1.5 m of the point where the look-at ray meets the ground, which is the player position shifted toward the camera's view direction by 0.9 m divided by tan(56 degrees)

#### Scenario: Sky keeps the old aim
- **WHEN** the pointer is above the horizon in the low view
- **THEN** the aim point is the previous one

#### Scenario: Minimap rotation
- **WHEN** the azimuth changes by 90 degrees
- **THEN** the minimap rotates by the same angle

#### Scenario: Outside the canvas
- **WHEN** the pointer leaves the canvas
- **THEN** the aim point stays where it was and the pointer is flagged as outside
