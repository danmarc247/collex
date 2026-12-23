# smeared-paint Specification

## Purpose

Directional smears show where a kill came from while preserving seeded combat and the cost of rendering painted floors.

## Requirements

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
- **THEN** they pass unchanged, and the `combat` stream gives the same numbers after a scripted fight as before the change

#### Scenario: Cut to black unchanged
- **WHEN** a crit kill with `cut_to_black` also writes void
- **THEN** its second event still has radius 0.5, paint 7, angle 0 and streak 0

### Requirement: Kill brush
The view SHALL draw a kill splat with the parts of the reference below, in that order, in the paint colour of the event (hue jittered by plus or minus 6 per cent lightness from the event's own seeded stream). Chalk-white and black fleck slabs at random angles SHALL no longer be drawn.

#### Scenario: Worked example, crimson kill
- **WHEN** a crimson (`#D1123F`) kill with radius 2.0 m and streak 2.6 m is drawn at 8 pixels per metre
- **THEN** r is 16 px, the smear is 20.8 px long and 8.8 px wide at the start, the bristles are `#730A23` and 12.5 to 20.8 px long, and 5 to 8 of them exist

#### Scenario: No confetti colours
- **WHEN** a crimson kill is drawn on an empty canvas and every painted pixel with alpha 0.3 or more is read
- **THEN** each one is within 12 per cent of the hue of `#D1123F` (no white, no black, no other hue)

#### Scenario: Numbers in the tuning
- **WHEN** `PAINT` is read
- **THEN** `drips` is 2 and `speckles` is 3 (they were 5 and 14)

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

#### Scenario: The old brush fails the test
- **WHEN** the same test is run against the brush as it was before this change
- **THEN** at least 3 of the 12 combinations fail it, so the test would have caught the confetti

#### Scenario: Halberd streak keeps working
- **WHEN** a halberd streak event (streak equal to the arc length) is drawn
- **THEN** it also gets 5 to 8 bristle lines, and its pool and smear shape are those of today

### Requirement: Cost of a splat
Drawing one kill splat SHALL use at most 48 canvas fill or stroke operations (main pool and satellites 3, scrape 1, smear at most 14 blobs, bristles at most 8, drips at most 10, speckles 3). The paint canvas size (at most 512 pixels a side), the texture upload rule (only when dirty, once per frame) and the number of draw calls SHALL stay as they are.

#### Scenario: Operation count
- **WHEN** the 2D context is spied during a kill splat of radius 2.5 m
- **THEN** at most 48 fill and stroke calls are made

#### Scenario: Upload only when changed
- **WHEN** 60 frames pass with no splat
- **THEN** the paint texture is uploaded 0 times, and after one splat it is uploaded once

#### Scenario: Frame budget
- **WHEN** the fixed-camera level view test renders a floor with 40 splats
- **THEN** the draw calls are the same as with none
