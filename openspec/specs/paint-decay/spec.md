# paint-decay Specification

## Purpose

Players can keep floor paint permanently or let it expire on a deterministic timer that takes effect at the next level.

## Requirements

### Requirement: The setting
The game SHALL have a setting `paintDecay` with the values `off`, `slow` and `fast`, default `off`, stored with the other settings (an older stored settings object without it reads as `off`). The settings menu SHALL show it as a row named FLOOR PAINT with the three texts PERMANENT, WEARS OFF 300 S and WEARS OFF 60 S.

#### Scenario: Old settings
- **WHEN** a stored settings object from before this change is loaded
- **THEN** it passes the schema and `paintDecay` is `off`

#### Scenario: Menu texts
- **WHEN** the settings menu is rendered
- **THEN** the row reads FLOOR PAINT and cycles through PERMANENT, WEARS OFF 300 S and WEARS OFF 60 S

### Requirement: When the setting is read
The value SHALL be read once when a level is entered and passed to the simulation as `paintDecaySteps`: 0 for `off`, 18000 for `slow` (300 s at 60 steps a second), 3600 for `fast` (60 s). A change made during a level SHALL apply from the next level load. The boot URL SHALL accept `?paintDecay=slow|fast|off` in test mode.

#### Scenario: Default
- **WHEN** a fresh profile starts a game
- **THEN** `paintDecay` is `off` and `paintDecaySteps` is 0

#### Scenario: Mid-level change
- **WHEN** the player switches from `off` to `fast` during a level
- **THEN** paint on that level still never expires, and the next level load uses 3600 steps

### Requirement: Off means unchanged
With `paintDecaySteps` 0 the simulation SHALL run no decay code, allocate no extra memory and emit no decay event, and the requirement "No decay" of `paint-grid` SHALL hold: paint expires only when a level load clears the grid. With `slow` or `fast` the requirements of this capability take precedence over "No decay" and over nothing else in `paint-grid`.

#### Scenario: Ten minutes with off
- **WHEN** 10 minutes (36000 steps) pass on one level with `off`
- **THEN** every paint cell written earlier still holds its id and no `paintExpire` event was emitted

#### Scenario: No memory when off
- **WHEN** the `PaintGrid` of an `off` level is read
- **THEN** it has no `born` array, and with `fast` it has a `Uint32Array` of w x h entries (88 KB for 148 by 148)

#### Scenario: Existing goldens
- **WHEN** the simulation golden hashes are checked with `off`
- **THEN** they pass unchanged

### Requirement: Expiry rule
With decay on, the simulation SHALL record for each paint cell the tick at which it was last written (a new write of the same or another colour resets it) and SHALL clear a cell to 0 once `tick - born >= paintDecaySteps`. A cell holding void (7) SHALL never expire. Foam (6) SHALL expire by the same rule. The movement effect of a cell SHALL end when the cell clears.

#### Scenario: Rewrite resets
- **WHEN** a cell written at tick 600 is written again at tick 3000 with `fast`
- **THEN** it does not clear before tick 6600

#### Scenario: Void stays
- **WHEN** a void cell (from `cut_to_black`) passes 100000 steps with `fast`
- **THEN** it still holds 7

#### Scenario: Movement effect ends
- **WHEN** an ochre cell expires under the player
- **THEN** the next step's speed factor on that cell is 1.0, not 0.6

#### Scenario: Snapshot count
- **WHEN** 9 cells expire
- **THEN** `paintCells` in the snapshot is 9 lower in the next snapshot

### Requirement: Expiry is spread over a second
Each step SHALL examine only the cells whose index modulo 60 equals the tick modulo 60, so a cell is examined once a second and expires between `paintDecaySteps` and `paintDecaySteps + 59` steps after its last write.

#### Scenario: Worked example, fast
- **WHEN** with `fast` a cell of index 1000 is written at tick 600
- **THEN** it is first examined at or after tick 4200 where tick modulo 60 equals 1000 modulo 60 = 40, which is tick 4240, so it clears 3640 steps (60.67 s) after the write

#### Scenario: A splat dissolves within one second
- **WHEN** a kill writes 9 cells at tick 600 with `fast`
- **THEN** all 9 are clear by tick 4259, and none was clear before tick 4200

### Requirement: Events and cap
Each cleared cell SHALL emit one event `paintExpire` with its column, row and former paint id. At most 128 cells SHALL be cleared in one step; cells over the cap SHALL stay until the next examination of their slice, 60 steps later. The result SHALL be the same for the same seed and input list and SHALL use no random draw.

#### Scenario: Cap
- **WHEN** 300 cells of one slice are due in the same step with `fast`
- **THEN** 128 clear in that step (lowest indices first), 128 at 60 steps later and 44 at 120 steps later, and no cell is cleared twice

#### Scenario: Deterministic
- **WHEN** the same seed and input list are run twice with `slow`
- **THEN** the two event lists and grids are equal at every step

#### Scenario: Cost
- **WHEN** a sector of 148 by 148 cells runs with `fast`
- **THEN** each step examines at most 366 cells (21,904 cells divided by 60, rounded up) and the step budget of 4 ms is not measurably changed

### Requirement: The view follows
On each `paintExpire` event the view SHALL erase the paint of that cell from the paint canvas with a soft hex-shaped erase (radius 1.1 times the hex radius, 3 pixel soft edge, `destination-out`), mark the layer dirty so the texture uploads once in that frame, and nothing else. With decay `off` the view SHALL do nothing different from today.

#### Scenario: Erase one cell
- **WHEN** a `paintExpire` event for a cell arrives and the cell's centre pixel was crimson with alpha 0.9
- **THEN** the alpha at that pixel is under 0.05 after the draw, the pixel of a neighbouring cell outside the erase radius keeps its alpha, and the layer is dirty

#### Scenario: One upload per frame
- **WHEN** 128 expire events arrive in one frame
- **THEN** the texture is uploaded once

#### Scenario: Off is silent
- **WHEN** a level runs with `off`
- **THEN** the view's erase function is never called
