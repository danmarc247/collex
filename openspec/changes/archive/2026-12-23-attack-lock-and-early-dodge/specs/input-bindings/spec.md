## MODIFIED Requirements

### Requirement: Action map
Devices SHALL map to named actions through one binding table (keys are KeyboardEvent codes, Mouse0 to Mouse2 are buttons). Defaults: up W/ArrowUp, down S/ArrowDown, left A/ArrowLeft, right D/ArrowRight, attack Mouse0/J, dodge Space, standGround ShiftLeft, interact F/E, stim Q, inventory I, camLeft Z, camRight X, pause Escape. No key SHALL be the default of two actions or of an action and a HUD key. Game code SHALL read these actions, not raw keys.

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
