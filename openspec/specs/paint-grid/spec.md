# paint-grid Specification

## Purpose

Track persistent paint coverage on the level floor, its effect on movement, and how the view draws each splat so that a smear shows where a kill came from. The optional fading of paint is specified in `paint-decay`.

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

### Requirement: Sonic Pole-Cannon streak
A swing of the Sonic Pole-Cannon (weapon class `halberd`) that hits at least one enemy SHALL write a streak along its arc at 0.75 of the weapon range, in cyan for combo step 0, crimson for step 1 and ochre for step 2, and emit one splat event whose streak value is the arc length.

#### Scenario: Combo colours
- **WHEN** the three combo steps each hit an enemy
- **THEN** the streaks are cyan, crimson, ochre in that order

#### Scenario: Whiff
- **WHEN** a swing hits nothing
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
Ochre paint SHALL slow the player to 0.6 of speed and walking enemies to 0.6 of speed; cyan SHALL raise the player and walking enemies to 1.25 of speed and SHALL cut the turn rate of walking enemies to 0.35 of normal, so that they slide past a player who sidesteps. Flying enemies SHALL ignore paint.

#### Scenario: Player on ochre
- **WHEN** the player moves over an ochre cell
- **THEN** the speed factor is multiplied by 0.6

#### Scenario: Enemy on cyan
- **WHEN** a walking enemy stands on cyan
- **THEN** its speed factor is 1.25 and its turn rate is 0.25 x 0.35 rad per step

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
The view SHALL draw each splat event once into a per-level canvas texture (8 px per metre, at most 512 px a side) read by the floor materials, with emissive glow per colour (cyan 1.85, crimson 1.45, ochre 0.95, amber 1.5, white 0.65, foam 0.05, void 0) and draw foam events as foam marks. The view SHALL NOT read the PaintGrid.

#### Scenario: Splat event
- **WHEN** a splat event with paint 1 arrives
- **THEN** one splat is drawn in 0x18e0d0 and the texture uploads on the next flush

#### Scenario: None paint
- **WHEN** a splat event carries paint 0
- **THEN** nothing is drawn

### Requirement: Kill splat carries the blow
The splat event of an enemy death SHALL carry as `angle` the direction from the player to the enemy, `atan2(dz, dx)` in the canvas convention of the brushes (x to the right, z down), plus a jitter of plus or minus 0.4 rad taken from the one random draw that the simulation already makes for the splat angle. It SHALL carry as `streak` the value `min(3.5, 1.3 x radius)` metres.

#### Scenario: Worked example
- **WHEN** the player stands at (10, 10), an enemy dies at (13, 14) and the kill radius is 2.0 m
- **THEN** the event angle is within 0.4 rad of atan2(4, 3) = 0.9273 and the streak is 2.6 m

#### Scenario: Streak cap
- **WHEN** the kill radius is 3.0 m (a large splatter bonus)
- **THEN** the streak is 3.5 m, not 3.9 m

### Requirement: Kill splat keeps the simulation unchanged
The angle and streak of a kill splat SHALL NOT add or remove any random draw and SHALL NOT change the paint grid, the radius, the colour or the order of events.

#### Scenario: Nothing else moves
- **WHEN** the existing simulation golden hashes and the paint grid tests are run
- **THEN** they pass, and the `combat` stream gives the same numbers with and without the drawn smear

#### Scenario: Cut to black unchanged
- **WHEN** a crit kill with `cut_to_black` also writes void
- **THEN** its second event still has radius 0.5, paint 7, angle 0 and streak 0

### Requirement: Kill brush
The view SHALL draw a kill splat with the parts of the reference below, in that order, in the paint colour of the event (hue jittered by plus or minus 6 per cent lightness from the event's own seeded stream). The brush SHALL draw no chalk-white or black flecks.

#### Scenario: Worked example, crimson kill
- **WHEN** a crimson (`#D1123F`) kill with radius 2.0 m and streak 2.6 m is drawn at 8 pixels per metre
- **THEN** r is 16 px, the smear is 20.8 px long and 8.8 px wide at the start, the bristles are `#730A23` and 12.5 to 20.8 px long, and 5 to 8 of them exist

#### Scenario: No confetti colours
- **WHEN** a crimson kill is drawn on an empty canvas and every painted pixel with alpha 0.3 or more is read
- **THEN** each one is within 12 per cent of the hue of `#D1123F` (no white, no black, no other hue)

#### Scenario: Numbers in the tuning
- **WHEN** `PAINT` is read
- **THEN** `drips` is 2 and `speckles` is 3

#### Scenario: Same event, same pixels
- **WHEN** the same splat event is drawn twice on two empty canvases
- **THEN** the pixel arrays are equal

#### Reference: Kill brush

Here r is the event radius in pixels (radius times 8 pixels per metre).

| Order | Part | Count | Size and place | Colour |
|---|---|---|---|---|
| 1 | main pool | 1 | ellipse, long radius 1.0 r, short radius 0.8 r, along the angle | alpha 0.92 |
| 2 | satellite lobes | 2 | 0.45 to 0.6 r, centred 0.6 r along the angle and up to 0.35 r across it | as the main pool |
| 3 | drag smear | 1 | from the centre along the angle, as long as `streak` metres, starting 0.55 r wide and tapering to 15 per cent | paint colour |
| 4 | bristle lines in the smear | 5 to 8 | 1 pixel wide, 60 to 100 per cent of the smear long | paint colour times 0.55, alpha 0.40 |
| 5 | scrape slash | 1 | along the angle, 1.2 r long and 0.25 r wide | paint colour times 0.50, alpha 0.35 |
| 6 | drips with tails | 2 (`PAINT.drips`) | | paint colour |
| 7 | speckles | 3 (`PAINT.speckles`) | 0.5 to 1.5 pixels | paint colour |

### Requirement: Reads as a smear, not as sprinkles
A kill splat drawn on an empty canvas SHALL form at most 6 separate islands (4-connected pixels with alpha 0.1 or more), and its largest island SHALL hold at least 75 per cent of all painted pixels, for each of the 4 colours cyan, crimson, ochre and amber at kill radii 1.5, 2.0 and 2.5 m.

#### Scenario: Islands
- **WHEN** the 12 combinations of colour and radius are drawn at angle 0.9273
- **THEN** each has at most 6 islands and the largest holds at least 75 per cent of the painted pixels

#### Scenario: Sonic Pole-Cannon streak
- **WHEN** a Sonic Pole-Cannon streak event (streak equal to the arc length) is drawn
- **THEN** it also gets 5 to 8 bristle lines

### Requirement: Cost of a splat
Drawing one kill splat SHALL use at most 48 canvas fill or stroke operations (main pool and satellites 3, scrape 1, smear at most 14 blobs, bristles at most 8, drips at most 10, speckles 3). The paint canvas size (at most 512 pixels a side), the texture upload rule (only when dirty, once per frame) SHALL hold, and a splat SHALL add no draw call.

#### Scenario: Operation count
- **WHEN** the 2D context is spied during a kill splat of radius 2.5 m
- **THEN** at most 48 fill and stroke calls are made

#### Scenario: Upload only when changed
- **WHEN** 60 frames pass with no splat
- **THEN** the paint texture is uploaded 0 times, and after one splat it is uploaded once

#### Scenario: Frame budget
- **WHEN** the fixed-camera level view test renders a floor with 40 splats
- **THEN** the draw calls are the same as with none
