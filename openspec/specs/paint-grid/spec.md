# paint-grid Specification

## Purpose

Track persistent paint coverage on the level floor, its effect on movement, and how the view draws each splat so that a smear shows where a kill came from. The optional fading of paint is specified in `paint-decay`.

## Requirements

### Requirement: Paint grid storage
The simulation SHALL keep one paint id per level cell in a PaintGrid (0 none, 1 cyan, 2 crimson, 3 ochre, 4 amber, 5 white, 6 foam, 7 void), reset to all zero whenever a level loads.

#### Scenario: New level
- **WHEN** a level is loaded (including a floor retry or return to the hub)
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

### Requirement: Sonic Hammer streak
A swing of the Sonic Hammer (weapon class `halberd`) that hits at least one enemy SHALL write a streak along its arc at 0.75 of the weapon range, in cyan for combo step 0, crimson for step 1 and ochre for step 2, and emit one splat event whose streak value is the arc length.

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
The view SHALL draw each splat event once into a tiled per-level paint layer read by the floor materials: colour and distance to the outline, at 6 texels per metre on Minimal, 8 on Low, 12 on Mid and 16 on High and Ultra, on every level size. Red, ochre and amber paint SHALL give off at most 5 per cent of their colour as light and cyan at most 30 per cent. Foam events SHALL be drawn as foam marks. The view SHALL NOT read the PaintGrid.

#### Scenario: Splat event
- **WHEN** a splat event with paint 1 arrives
- **THEN** one splat is drawn in 0x18e0d0 and the touched tiles upload on the next flush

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

### Requirement: Reads as a smear, not as sprinkles
A kill splat drawn on an empty floor SHALL form at most 12 separate islands, its largest island SHALL hold at least 90 per cent of all painted area, and its area SHALL be 0.55 to 1.5 times the disc of its radius, for cyan, crimson, ochre and amber at kill radii 1.5, 2.0 and 2.5 m.

#### Scenario: Islands
- **WHEN** the 12 combinations of colour and radius are drawn at angle 0.9273
- **THEN** each has at most 12 islands and the largest holds at least 90 per cent of the painted area

#### Scenario: Sonic Hammer streak
- **WHEN** a Sonic Hammer streak event (streak equal to the arc length) is drawn
- **THEN** it is one long stroke along the arc, at most 0.8 m from its middle line outwards

### Requirement: Scraped kill mark
The view SHALL draw a kill splat as scraped oil paint: a pool dragged along the angle of the event by broad knife pulls that tear into hairs where the paint runs out, thin strands ahead of it and a fine spray. It SHALL reach at least its streak ahead of the kill and at most 1.4 radii behind it. It SHALL use only the paint colour of the event in lighter and darker tones, with no chalk-white or black flecks.

#### Scenario: Shape of a kill
- **WHEN** a crimson kill with radius 2.0 m and streak 2.6 m is drawn at angle 0
- **THEN** its paint reaches more than 2.6 m ahead and less than 2.8 m behind

#### Scenario: No confetti colours
- **WHEN** a crimson kill is drawn on an empty floor and every painted place is read
- **THEN** each one is within 12 per cent of the hue of `#D1123F` (no white, no black, no other hue)

#### Scenario: Same event, same pixels
- **WHEN** the same splat event is drawn twice on two empty layers
- **THEN** the stored bytes are equal

### Requirement: Paint cost stays bounded
At most 5 splats SHALL land in one frame; later ones wait for the next frames. Only touched tiles SHALL upload, once per frame and only when something changed. A splat SHALL add no draw call.

#### Scenario: Upload only when changed
- **WHEN** 60 frames pass with no splat
- **THEN** the paint texture is uploaded 0 times, and after one splat it is uploaded once with at most 4 tiles

#### Scenario: Frame budget
- **WHEN** the fixed-camera level view test renders a floor with 40 splats
- **THEN** the draw calls are the same as with none
