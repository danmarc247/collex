# input-bindings Specification

## Purpose

Map keyboard, mouse and gamepad controls to named actions, decide what the HUD takes for itself, and let the player rebind keys and buttons.

## Requirements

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

### Requirement: Mouse behaviour
Left button held on open ground SHALL move toward the cursor, on an enemy SHALL walk into weapon range and attack, on a station within 1.7 m of the cursor SHALL walk up and interact (within 3.2 m at once). Right button held or Shift plus left button or J SHALL attack toward the cursor without moving. Middle drag SHALL rotate the camera by 0.006 rad per pixel, the wheel SHALL zoom, and the context menu SHALL be blocked.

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

### Requirement: What captures input
While the HUD captures input, movement and attack SHALL be zeroed and no ground cursor shown. Keys typed into input, select or textarea elements SHALL not reach the action map. The inventory action SHALL still toggle the inventory while captured.

#### Scenario: Capture conditions
- **WHEN** the flow is not playing, or any overlay of `xstate-overlay-machines` is open, the tactical map included, or a collapse sequence is active, or a text field has focus
- **THEN** the HUD captures input

#### Scenario: Menu open
- **WHEN** the settings dialog is open and W is held
- **THEN** the player does not move

#### Scenario: Typing in a field
- **WHEN** a text field has focus and a key is pressed
- **THEN** the key is not recorded as an action

### Requirement: HUD keys

During play the HUD SHALL capture keys for `inventory` (I and C by default), `skills` (K), `map` (M) and `atlas` (N) to toggle those panels. Once revealed, 0 or F9 SHALL toggle Debug and 9 SHALL toggle autoplay during play outside text fields. Test mode disables these shortcuts. In a zone T offers a return to the hub. In an outpost V, G, B, T, L and P SHALL open the vendor, calibration, bounties, stash, telemetry wall and Proving Bay. Escape SHALL close the open panel, or pause or resume when none is open (`menu-screen-stack`).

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

### Requirement: Bindings change live
`createInput` SHALL offer `setBindings(bindings, padBindings)`, which SHALL take effect on the next key or button event without recreating the input.

#### Scenario: Live change
- **WHEN** `setBindings` gives `attack: ['KeyK']` and then `KeyK` is pressed
- **THEN** `input.pressed('attack')` is true and a press of `KeyJ` no longer triggers `attack`

### Requirement: Capture
Selecting a binding slot in the Controls tab SHALL start capture. The next key press, mouse button 3 or 4, or gamepad button press SHALL become that slot's input, and capture SHALL end. Escape SHALL cancel capture and leave the slot unchanged. Capture SHALL end by itself after 8 seconds. While capture is on, the press SHALL NOT trigger any game action.

#### Scenario: Bind a key
- **WHEN** the stim slot is selected and `KeyV` is pressed
- **THEN** `bindings.stim` is `['KeyV']` and the slot shows "V"

#### Scenario: Cancel
- **WHEN** capture is on and Escape is pressed
- **THEN** the binding is unchanged and the Controls tab is still open

#### Scenario: Timeout
- **WHEN** capture is on and 8 seconds pass with no input
- **THEN** capture ends and the binding is unchanged

#### Scenario: No action while capturing
- **WHEN** capture is on for the stim slot and `Space` is pressed
- **THEN** the dodge action is not triggered and the conflict screen for `Space` opens (see Conflicts)

#### Scenario: Pad capture
- **WHEN** the interact pad slot is selected and a connected standard pad's button 3 is pressed
- **THEN** `padBindings.interact` contains 3

### Requirement: Conflicts
Binding an input that another action already uses SHALL open a confirm screen with Swap, Replace and Cancel. Swap SHALL give the other action the input the target slot had (or remove the input if the slot was empty). Replace SHALL remove the input from the other action, and SHALL be disabled if that would leave the other action with no binding. Cancel SHALL change nothing. Within one action an input SHALL appear at most once.

#### Scenario: Swap
- **WHEN** `dodge` has `Space`, `stim` has `KeyQ`, and the stim slot of `KeyQ` is rebound to `Space` and Swap is chosen
- **THEN** `stim` has `Space` and `dodge` has `KeyQ`

#### Scenario: Replace blocked
- **WHEN** `inventory` has only `KeyI`, and `stim` is rebound to `KeyI`
- **THEN** Replace is disabled and Swap and Cancel are available

#### Scenario: Replace
- **WHEN** `dodge` has `Space` and `KeyR`, and `stim` is rebound to `Space` with Replace
- **THEN** `stim` has `Space` and `dodge` has only `KeyR`

#### Scenario: Same action twice
- **WHEN** a second slot of `attack` is bound to `KeyJ` which `attack` already has
- **THEN** no conflict screen opens and the list is unchanged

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

### Requirement: Reset
Each action row SHALL have a Reset button that restores that action's default bindings, and the tab SHALL have Reset all behind a confirm screen. Resetting an action whose defaults clash with another action's current bindings SHALL open the conflict screen for each clash.

#### Scenario: Reset one
- **WHEN** `stim` was rebound to `KeyV` and its Reset is activated
- **THEN** `bindings.stim` is `['KeyQ']`

#### Scenario: Reset all
- **WHEN** several actions were rebound and Reset all is confirmed
- **THEN** `bindings` and `padBindings` equal the defaults

#### Scenario: Reset all can be cancelled
- **WHEN** Reset all is chosen and the confirm screen is cancelled
- **THEN** nothing changes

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

### Requirement: Controls tab
Settings SHALL have a Controls tab that lists the 16 core actions with their keyboard and mouse slots and, for the 10 actions that have them, their gamepad slots. The 4 skill actions SHALL follow in a section of their own that can be folded. Key names SHALL be shown in words (`Space`, `Shift (left)`, `Mouse 4`, `Pad A`) and, for letter keys, as the layout's character where `navigator.keyboard.getLayoutMap()` is available.

#### Scenario: Rows
- **WHEN** the Controls tab opens
- **THEN** it shows 16 core action rows, 10 of them with gamepad slots, and the section with the 4 skill rows

#### Scenario: Pad layout unknown
- **WHEN** a connected pad reports `mapping` other than `standard`
- **THEN** the tab shows "Controller layout not recognised: defaults in use" and pad slots are disabled

### Requirement: Controls tab without a mouse
Every slot, Reset and Remove of the Controls tab SHALL be a button reachable by keyboard and gamepad, with an accessible name such as "Dodge, input 1: Space, change". The screen SHALL announce the result of a change in an `aria-live` region.

#### Scenario: Accessible name
- **WHEN** the first dodge slot is read by the accessibility tree
- **THEN** its name is "Dodge, input 1: Space, change"

#### Scenario: Announcement
- **WHEN** a binding changes
- **THEN** the live region reads "Stim is now V"

### Requirement: A bound key belongs to its action

A key that the player has bound to an action SHALL trigger only that action, not the HUD panel or outpost service on the same key (see HUD keys). The key list on the pause screen SHALL show the key at that action and SHALL leave out a panel without a key.

#### Scenario: HUD key bound to an action

- **WHEN** `attack` is bound to `KeyK` and K is pressed during play
- **THEN** the attack action is pressed, the skill loadout stays closed, and the key list on the pause screen shows K at the attack and no longer at the skill loadout

#### Scenario: Outpost key bound to an action

- **WHEN** `stim` is bound to `KeyP` and P is pressed in an outpost
- **THEN** the Proving Bay does not change its mode

### Requirement: Key hints follow the bindings

Every HUD text and key mark that names a key of an action or a panel SHALL show the key that is bound now, by default the first one of the action. It SHALL change without a reload. A panel whose key has been bound to an action SHALL show no key. Mouse gestures, Escape in panels and debug keys are fixed and MAY be written out.

#### Scenario: Rebound action

- **WHEN** `dodge` is bound to `KeyV`
- **THEN** the hint strip says "V dodge" and the dodge tile of the skill loadout shows V

#### Scenario: Panel key taken

- **WHEN** `inventory` is bound to `KeyM`
- **THEN** the title of the minimap says "Click for the tactical map" and names no key

### Requirement: Shoulder button with two jobs
LB and LT open the skill chords. An action bound to one of them SHALL run when the button comes up within 0.35 seconds and no face button was pressed with it, and SHALL NOT run otherwise.

#### Scenario: Shoulder held for a skill
- **WHEN** LB is held, X is pressed and both are let go
- **THEN** the first skill is used and the hero does not dodge

#### Scenario: Shoulder tapped
- **WHEN** LB is pressed and let go within 0.35 seconds
- **THEN** the hero dodges once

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

### Requirement: Keyboard-only aim isolation and camera zoom parity
Keyboard-only play (`WASD` and `J`/`U`) SHALL decouple aiming from a stationary mouse cursor resting over the canvas, root movement when `standGround` is held during attack, and support camera zoom via `[`/`]` keys and gamepad `L3` cycle. Side mouse buttons (`Mouse3`/`Mouse4`) bound to panels (including `guide`) SHALL work across the window to open and close overlays.

#### Scenario: Stationary mouse does not hijack keyboard-only aim
- **WHEN** the mouse cursor rests inside the canvas and the player moves with keyboard input and attacks with `J`
- **THEN** the aim follows the hero's facing direction until the mouse moves or clicks

#### Scenario: NPC operator click walks into talk range across all five hubs
- **WHEN** a player clicks a station operator from the operator side in any of the five outposts
- **THEN** the hero walks within conversational reach of the operator, `nearStation` resolves to that station, and `talkKey` only appears once within `PLAYER.stationRange` of the speaker
