# r188-rendering Specification

## Purpose

Measure GPU work and memory, improve lighting and gradients, and preserve the fallback rendering path.

## Requirements

### Requirement: Time of the graphics card
Debug and the benchmark SHALL report the time the graphics card needs for a frame, apart from the time of the processor. Where the browser cannot measure it, they SHALL say so instead of showing a number.

#### Scenario: Measured frame
- **WHEN** a benchmark runs in a browser that can time the graphics card
- **THEN** its report holds the median graphics card time of the frames next to the processor time

#### Scenario: No timer in the browser
- **WHEN** the browser offers no timer
- **THEN** the report and the overlay say that the time is not available and the game runs as before

### Requirement: Memory by creator
Debug SHALL list the memory of textures and buffers by the pass or scene that made them. Leaving a Zone SHALL release what only that Zone used.

#### Scenario: Zone changes
- **WHEN** the player goes from an Outpost to a Zone and back three times
- **THEN** the tracked memory after the third return is at most 2 % above that after the first

### Requirement: Smooth dark gradients
The final picture SHALL be dithered so that slow gradients in dark places show no bands. The pattern SHALL NOT flicker with Reduce flashing or in test mode.

#### Scenario: Dark ramp
- **WHEN** a slow ramp between two dark colours is drawn
- **THEN** no run of equal pixels along the ramp is longer than a third of the run without dithering

### Requirement: Light in the shade
Contact shade SHALL weaken indirect light only, never lamps or glowing parts. Metal on dark floors SHALL stay readable outside of lamp light.

#### Scenario: Neon in a corner
- **WHEN** a glowing tube stands in a shaded corner
- **THEN** its brightness is the same with contact shade on and off

### Requirement: Local colour of neon
Figures and props SHALL take on the colour of the neon near them from light baked once when a Zone loads, without a frame over 33 ms. Only the two neon hues of the Zone SHALL enter this light, and floors and walls SHALL keep their own colour.

#### Scenario: Two hues in one Zone
- **WHEN** the same figure stands beside each of the two neon hues of a Zone, outside of lamp light
- **THEN** its shaded side leans towards the hue beside it

#### Scenario: No third hue
- **WHEN** the light of every Zone is baked
- **THEN** each place of the grid holds a mix of the two neon hues of that Zone and nothing else

### Requirement: Live screens
A terminal screen in an Outpost SHALL show live text of the game where the browser can draw page content into a texture, and its present picture everywhere else.

#### Scenario: Browser without the feature
- **WHEN** the browser cannot draw page content into a texture
- **THEN** the terminal shows the present picture and no error is reported

### Requirement: Recorded apparition
A recording in the story SHALL be able to appear as a cloud of splats sampled from a model of the game. It SHALL be drawn on the high and ultra tiers, and the present presentation SHALL stay on the others.

#### Scenario: Leaving the scene
- **WHEN** the apparition ends or the player leaves
- **THEN** its memory is released
