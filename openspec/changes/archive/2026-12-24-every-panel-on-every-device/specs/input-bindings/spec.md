## MODIFIED Requirements

### Requirement: Action map
Game code SHALL read named actions from one table of KeyboardEvent codes and Mouse0 to Mouse4. Defaults: up W/ArrowUp, down S/ArrowDown, left A/ArrowLeft, right D/ArrowRight, attack Mouse0/J, dodge Space, standGround ShiftLeft, interact F/E, stim Q, inventory I/C, skills K, map M, atlas N, camLeft Z, camRight X, pause Escape, skill1 to skill4 the digits 1 to 4. Defaults SHALL be unique across actions, outpost shortcuts and debug keys.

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
- **WHEN** the default bindings, the debug view key and the outpost shortcuts are compared
- **THEN** no key code appears twice

### Requirement: Gamepad
Poll the first standard gamepad once per frame. The left stick moves (dead zone 0.18). The right stick aims (dead zone 0.22), overriding mouse aim above 0.05. Analog presses start above 0.35. Stick and keyboard movement SHALL add and clamp to 1. Holding LB or LT with X, Y, B or A SHALL trigger skills 1 to 4 respectively.

#### Reference: Gamepad defaults

A or RT attacks, B or LB dodges, X interacts, Y or RB uses a stim, Back opens inventory, right stick click opens skills, D-pad up opens the tactical map and down opens the atlas. Start pauses. D-pad left and right rotate the camera.

#### Scenario: Dead zone
- **WHEN** the left stick is deflected 0.1
- **THEN** the pad move input is 0

#### Scenario: Edge buttons
- **WHEN** B is held across three frames
- **THEN** dodgePressed is true on the first frame only

#### Scenario: Pad disconnected
- **WHEN** no pad is connected
- **THEN** the pad is inactive and all pad values are zero

### Requirement: Reserved inputs
`Escape`, `Mouse0`, `Mouse1` and `Mouse2` SHALL NOT be bindable to another action and SHALL be shown locked in the tab. `Escape` SHALL stay bound to `pause`. No edit in the tab SHALL leave an action without a binding, and every action except `skills`, `map` and `atlas` SHALL always have at least one keyboard or mouse binding (see *Bindings are a setting*).

#### Scenario: Escape refused
- **WHEN** capture is on for the dodge slot and Escape is pressed
- **THEN** capture is cancelled (Escape cancels) and `bindings.dodge` is unchanged

#### Scenario: Locked mouse buttons
- **WHEN** the Controls tab is shown
- **THEN** the `Mouse0` binding of `attack` has a lock marker and its remove button is disabled

#### Scenario: Last binding
- **WHEN** an action has one binding and its remove button is activated
- **THEN** the binding stays and the tab says "Every action needs one input"

### Requirement: Persistence
Bindings SHALL be saved with the settings and validated with zod. Entries that are not a known code, actions that are missing and arrays that are empty or longer than 3 SHALL be replaced by that action's default, except that an empty array stays for `skills`, `map` and `atlas`; a default of a panel action that another action uses is left out (*Panel keys can be moved*). The other settings SHALL load unchanged. Settings without bindings SHALL load with the defaults.

#### Scenario: Round trip
- **WHEN** `stim` is bound to `KeyV`, the game is reloaded
- **THEN** `bindings.stim` is `['KeyV']`

#### Scenario: Bad entry
- **WHEN** the stored `bindings.dodge` is `['NotAKey']`
- **THEN** `bindings.dodge` loads as the default and `bindings.attack` is as stored

#### Scenario: Old settings
- **WHEN** settings without `bindings` are loaded
- **THEN** the defaults are used and volumes are unchanged

### Requirement: HUD keys

During play the HUD SHALL capture keys for `inventory` (I and C by default), `skills` (K), `map` (M) and `atlas` (N) to toggle those panels. Tab or F9 SHALL toggle the debug view where it is available, never in test mode. In an outpost V, G, B, T, L and P SHALL open the vendor, calibration, bounties, stash, telemetry wall and Proving Bay. Escape SHALL close the open panel, or pause or resume when none is open (`menu-screen-stack`).

#### Scenario: Escape order

- **WHEN** the world map is open over a playing game and Escape is pressed
- **THEN** the world map closes and the game is not paused

#### Scenario: Keys off in test mode

- **WHEN** the game runs with `?test=1`
- **THEN** Tab and F9 do not open the debug view

### Requirement: Bindings are a setting
The settings SHALL contain `bindings`, a record from each of the 20 actions (reference below) to 1 to 3 input codes, and `padBindings`, a record from `attack`, `dodge`, `interact`, `stim`, `inventory`, `skills`, `map`, `atlas`, `camLeft` and `camRight` to 1 or 2 standard gamepad button indices (0 to 15, without the Start button 9). `skills`, `map` and `atlas` MAY have none when a stored layout has given their default to another action. Their defaults SHALL be those of *Action map* and *Gamepad*.

#### Scenario: Defaults
- **WHEN** a new save loads
- **THEN** `bindings.dodge` is `['Space']` and `bindings.standGround` is `['ShiftLeft']` and `padBindings.dodge` is `[1, 4]`

#### Scenario: Pad table is data
- **WHEN** `padBindings.interact` is set to `[0]` and a pad's button 0 goes down
- **THEN** `pad.interactPressed` is true on that poll, and `pad.attack` is no longer true from button 0

#### Reference: Bindings are a setting

The 16 core actions `up`, `down`, `left`, `right`, `attack`, `dodge`, `standGround`, `interact`, `stim`, `inventory`, `skills`, `map`, `atlas`, `camLeft`, `camRight` and `pause`, and the 4 skill actions `skill1` to `skill4`.

### Requirement: Controls tab
Settings SHALL have a Controls tab that lists the 16 core actions with their keyboard and mouse slots and, for the 10 actions that have them, their gamepad slots. The 4 skill actions SHALL follow in a section of their own that can be folded. Key names SHALL be shown in words (`Space`, `Shift (left)`, `Mouse 4`, `Pad A`) and, for letter keys, as the layout's character where `navigator.keyboard.getLayoutMap()` is available.

#### Scenario: Rows
- **WHEN** the Controls tab opens
- **THEN** it shows 16 core action rows, 10 of them with gamepad slots, and the section with the 4 skill rows

#### Scenario: Pad layout unknown
- **WHEN** a connected pad reports `mapping` other than `standard`
- **THEN** the tab shows "Controller layout not recognised: defaults in use" and pad slots are disabled

## ADDED Requirements

### Requirement: Panels from the gamepad
A press of the gamepad buttons bound to `skills` (right stick by default), `map` (D-pad up) and `atlas` (D-pad down) SHALL toggle the skill loadout, the tactical map and the world atlas during play. While a menu or panel has the input, D-pad up and down SHALL move the focus as before and SHALL NOT open anything.

#### Scenario: Map from the gamepad
- **WHEN** D-pad up is pressed during play
- **THEN** the tactical map opens, and the same press moves no focus

#### Scenario: D-pad in a panel
- **WHEN** a panel is open and D-pad down is pressed
- **THEN** the focus moves and the world atlas stays closed

### Requirement: Panel keys can be moved
The Controls tab SHALL offer the panel actions like every other action, with the same rules for conflicts, reset and saving. A layout stored before these actions existed SHALL keep every key and button the player chose; a panel action whose default is taken SHALL start without that input.

#### Scenario: Map on another key
- **WHEN** `map` is bound to `KeyH` and H is pressed during play
- **THEN** the tactical map opens, M does nothing, and hints and the key list show H

#### Scenario: Older layout uses a panel key
- **WHEN** a stored layout without panel actions has `attack` on `KeyK` and the pad's `dodge` on D-pad up
- **THEN** both stay as they are, `skills` has no key and `map` has no pad button
