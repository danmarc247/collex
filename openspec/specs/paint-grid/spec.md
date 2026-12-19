# paint-grid Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Paint grid storage
The simulation SHALL keep one paint id per level cell in a PaintGrid (0 none, 1 cyan, 2 crimson, 3 ochre, 4 amber, 5 white, 6 foam, 7 void), reset to all zero whenever a level loads.

#### Scenario: New level
- **WHEN** a level is loaded (including respawn to the hub)
- **THEN** every paint cell is 0 and the snapshot `paintCells` is 0

#### Scenario: Count in snapshot
- **WHEN** one kill splat has written 9 cells
- **THEN** `paintCells` in the snapshot is 9

### Requirement: Where paint can be written
A paint write SHALL succeed only on a floor cell inside the grid that does not hold void; void paint SHALL never be overwritten.

#### Scenario: Wall or outside
- **WHEN** a splat covers a wall cell or a cell outside the level
- **THEN** that cell is not written

#### Scenario: Void is permanent
- **WHEN** a cell holds void (7) and crimson is splatted on it
- **THEN** the cell still holds 7

### Requirement: Kill splat
An enemy death SHALL write a round blob of paint (every hex whose centre lies within the radius) with radius 1.5 to 2.5 m (random from the combat stream) times (1 + splatterPct / 100), and emit a splat event. A blob SHALL use a radius of at least 0.55 m and write the centre cell when no centre lies inside.

#### Scenario: Plain kill colour
- **WHEN** an enemy dies and no colour effect is held
- **THEN** the blob is crimson (2)

#### Scenario: Colour effects
- **WHEN** the player holds industrial_cyan, monochrome_bleach, or sodium_overdrive with a crit kill
- **THEN** the blob is cyan (1), white (5), or amber (4); the order of priority is cyan, white, amber

#### Scenario: Cut to black
- **WHEN** a crit kill happens while cut_to_black is held and the kill cell is floor
- **THEN** that one cell becomes void (7) and a second splat event (radius 0.5, paint 7) is emitted

### Requirement: Halberd streak
A halberd swing that hits at least one enemy SHALL write a streak along its arc at 0.75 of the weapon range, in cyan for combo step 0, crimson for step 1 and ochre for step 2, and emit one splat event whose streak value is the arc length.

#### Scenario: Combo colours
- **WHEN** the three halberd combo steps each hit an enemy
- **THEN** the streaks are cyan, crimson, ochre in that order

#### Scenario: Whiff
- **WHEN** a halberd swing hits nothing
- **THEN** no paint is written and no splat event is emitted

### Requirement: Canister pool
A canister projectile SHALL write an ochre blob of radius 2 m (ENEMY.canisterPool) where it lands.

#### Scenario: Canister lands
- **WHEN** an enemy canister reaches the end of its 40 step flight
- **THEN** floor hexes within 2 m of the landing point become ochre (3)

#### Scenario: Canister over wall
- **WHEN** part of the pool lies on wall cells
- **THEN** only the floor cells are written

### Requirement: Paint effect on movement
Ochre paint SHALL slow the player to 0.6 of speed and walking enemies to 0.6 of speed; cyan SHALL raise the player to 1.25 of speed and, for walking enemies, cut acceleration to 0.3 and turn rate to 0.35 of normal. Flying enemies SHALL ignore paint.

#### Scenario: Player on ochre
- **WHEN** the player moves over an ochre cell
- **THEN** the speed factor is multiplied by 0.6

#### Scenario: Enemy on cyan
- **WHEN** a walking enemy stands on cyan
- **THEN** its acceleration factor is S.accel x 0.3 and its turn rate is 0.25 x 0.35 rad per step, so it slides

#### Scenario: Flyer
- **WHEN** a flying enemy is above ochre
- **THEN** its speed is unchanged

### Requirement: Paint and footsteps
A footstep on any painted cell (id not 0) SHALL be emitted as wet, like asphalt and flooded surfaces.

#### Scenario: Step on paint
- **WHEN** the player completes a stride on a crimson cell of a concrete floor
- **THEN** the step event has wet true

#### Scenario: Step on bare concrete
- **WHEN** the stride lands on an unpainted concrete cell
- **THEN** wet is false

### Requirement: Corpse foam
A corpse SHALL turn into one foam cell (6) at its position 300 steps after death, emit a foam event and then disappear.

#### Scenario: Corpse timer
- **WHEN** 300 steps pass after an enemy death
- **THEN** the corpse entity is destroyed and its cell holds foam, unless it holds void or is not floor

#### Scenario: Foam over paint
- **WHEN** the corpse lies on crimson
- **THEN** the cell becomes foam (6)

### Requirement: No decay
Paint SHALL NOT fade, dry or expire during a level; only a level load clears it.

#### Scenario: Long stay
- **WHEN** 10 minutes pass on one level
- **THEN** all paint cells written earlier still hold their ids

#### Scenario: Leave and return
- **WHEN** the player leaves a level and loads another
- **THEN** the new level starts clean

### Requirement: Paint in the view
The view SHALL draw each splat event once into a per-level canvas texture (8 px per metre, at most 1024 px) read by the floor materials, with emissive glow per colour (cyan 1.85, crimson 1.45, ochre 0.95, amber 1.5, white 0.65, foam 0.05, void 0) and draw foam events as foam marks. The view SHALL NOT read the PaintGrid.

#### Scenario: Splat event
- **WHEN** a splat event with paint 1 arrives
- **THEN** one splat is drawn in 0x18e0d0 and the texture uploads on the next flush

#### Scenario: None paint
- **WHEN** a splat event carries paint 0
- **THEN** nothing is drawn
