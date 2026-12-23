# key-rebinding Specification

## Purpose

TBD - created by archiving change key-rebinding. Update Purpose after archive.

## Requirements

### Requirement: Bindings are a setting
The settings SHALL contain `bindings`, a record from each of the 13 core actions (reference below) to 1 to 3 input codes, and `padBindings`, a record from each action except the four movement actions, `standGround` and `pause` to 1 or 2 standard gamepad button indices (0 to 15). Their defaults SHALL equal `DEFAULT_BINDINGS` and today's pad table.

#### Scenario: Defaults
- **WHEN** a new save loads
- **THEN** `bindings.dodge` is `['Space']` and `bindings.standGround` is `['ShiftLeft']` and `padBindings.dodge` is `[1, 4]`

#### Scenario: Pad table is data
- **WHEN** `padBindings.interact` is set to `[0]` and a pad's button 0 goes down
- **THEN** `pad.interactPressed` is true on that poll, and `pad.attack` is no longer true from button 0

#### Reference: Bindings are a setting

The 13 core actions: `up`, `down`, `left`, `right`, `attack`, `dodge`, `standGround`, `interact`, `stim`, `inventory`, `camLeft`, `camRight`, `pause`.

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
`Escape`, `Mouse0`, `Mouse1` and `Mouse2` SHALL NOT be bindable to another action and SHALL be shown locked in the tab. `Escape` SHALL stay bound to `pause`. No action SHALL ever have zero bindings, and every action SHALL keep at least one keyboard or mouse binding.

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
Bindings SHALL be saved with the settings and validated with zod. Entries that are not a known code, actions that are missing and arrays that are empty or longer than 3 SHALL be replaced by that action's default; the other settings SHALL load unchanged. Settings saved before this change SHALL load with the defaults.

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
Settings SHALL have a Controls tab that lists the 13 core actions with their keyboard and mouse slots and, for the 7 actions that have them, their gamepad slots. Key names SHALL be shown in words (`Space`, `Shift (left)`, `Mouse 4`, `Pad A`) and, for letter keys, as the layout's character where `navigator.keyboard.getLayoutMap()` is available.

#### Scenario: Rows
- **WHEN** the Controls tab opens
- **THEN** it shows 12 action rows and 7 rows with gamepad slots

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

### Requirement: Automated accessibility check
The end-to-end suite SHALL run `@axe-core/playwright` on the title, pause, settings, controls, inventory, character tab and one station panel at 1280x720 and 640x360 with `?test=1&forceWebGL=1`, and SHALL fail on any violation of impact `serious` or `critical`. The result of every other impact SHALL be written to the test report. The check SHALL include the rules for name, role, value, focus order, colour contrast and `aria-hidden` focus.

#### Scenario: Clean screens
- **WHEN** the axe check runs on the 7 screens at both sizes
- **THEN** 14 scans finish with 0 serious or critical violations

#### Scenario: A violation fails the run
- **WHEN** a button without an accessible name is added to the settings screen
- **THEN** the axe test fails and names the button

#### Scenario: Report
- **WHEN** the suite finishes
- **THEN** the report lists the minor and moderate findings, if any, per screen and size
