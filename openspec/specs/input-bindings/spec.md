# input-bindings Specification

## Purpose

Map physical controls to named gameplay actions across input devices.

## Requirements

### Requirement: Action map
Devices SHALL map to named actions through one binding table (keys are KeyboardEvent codes, Mouse0 to Mouse2 are buttons). Defaults: up W/ArrowUp, down S/ArrowDown, left A/ArrowLeft, right D/ArrowRight, attack Mouse0/J, dodge Space, standGround ShiftLeft, interact F/E, stim Q, inventory I, camLeft Z, camRight X, pause Escape. C opens gear and G opens calibration at the hub. No key SHALL be the default of two actions or of an action and a HUD key. Game code SHALL read these actions, not raw keys.

#### Scenario: Press and hold
- **WHEN** KeyW goes down
- **THEN** held(up) is true and pressed(up) is true until the end of that frame

#### Scenario: Auto-repeat ignored
- **WHEN** the browser repeats a held key
- **THEN** pressed does not fire again

#### Scenario: Focus loss
- **WHEN** the window loses focus
- **THEN** all held keys, left and right buttons and Shift are released

#### Scenario: Shift stands still
- **WHEN** ShiftLeft is held and the left button is pressed on open ground
- **THEN** the player attacks on the spot, does not dodge and spends no dodge energy

#### Scenario: One key, one meaning
- **WHEN** the default bindings and the HUD keys are compared
- **THEN** no key code appears twice

### Requirement: Mouse behaviour
Left button held on open ground SHALL move toward the cursor, on an enemy SHALL walk into weapon range and attack, on a station within 1.7 m of the cursor SHALL walk up and interact (within 2.3 m at once). Right button held or Shift plus left button or J SHALL attack toward the cursor without moving. Middle drag SHALL rotate the camera by 0.006 rad per pixel, the wheel SHALL zoom, and the context menu SHALL be blocked.

#### Scenario: Click on ground
- **WHEN** the left button is held over open ground
- **THEN** the move target is the cursor's ground point

#### Scenario: Shift attack
- **WHEN** the left button is held with Shift
- **THEN** the player attacks toward the cursor and the move target is cleared

#### Scenario: Keys cancel click-move
- **WHEN** a movement key is held while a click-move target is set
- **THEN** the move target and any pending station click are cleared

### Requirement: Gamepad
The first connected standard gamepad SHALL be polled once per frame: left stick moves (dead zone 0.18), right stick aims (dead zone 0.22) and overrides the mouse aim when deflected over 0.05, A or RT attacks, B or LB dodges, X interacts, Y or RB uses a stim, Back toggles the inventory, Start pauses, D-pad left and right rotate the camera. Analog buttons count as pressed above 0.35. Stick and keyboard movement SHALL add and clamp to 1.

#### Scenario: Dead zone
- **WHEN** the left stick is deflected 0.1
- **THEN** the pad move input is 0

#### Scenario: Edge buttons
- **WHEN** B is held across three frames
- **THEN** dodgePressed is true on the first frame only

#### Scenario: Pad disconnected
- **WHEN** no pad is connected
- **THEN** the pad is inactive and all pad values are zero

### Requirement: What captures input
While the HUD captures input, movement and attack SHALL be zeroed and no ground cursor shown. Keys typed into input, select or textarea elements SHALL not reach the action map. The inventory action SHALL still toggle the inventory while captured.

#### Scenario: Capture conditions
- **WHEN** the flow is not playing, or the inventory, a station panel other than the exit, the settings, the world map or the debug view is open, or a conversation with choices or a collapse sequence is active, or a text field has focus
- **THEN** the HUD captures input

#### Scenario: Menu open
- **WHEN** the settings dialog is open and W is held
- **THEN** the player does not move

#### Scenario: Typing in a field
- **WHEN** a text field has focus and a key is pressed
- **THEN** the key is not recorded as an action

### Requirement: HUD keys
The HUD SHALL own these keys in the capture phase: Tab or F9 toggles the debug view (outside test mode), M toggles the expanded minimap and N the world map (only while playing and no other overlay is open), and Escape closes the topmost layer in this order: debug view, world map, settings, station panel, inventory, then pauses or resumes.

#### Scenario: Escape order
- **WHEN** the world map is open over a playing game and Escape is pressed
- **THEN** the world map closes and the game is not paused

#### Scenario: Keys off in test mode
- **WHEN** the game runs with `?test=1`
- **THEN** Tab and F9 do not open the debug view
