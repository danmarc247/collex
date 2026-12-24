# quality-tiers Specification

## Purpose

Adapt rendering cost and scene detail to the device.

## Requirements

### Requirement: Five device tiers
The game SHALL define five quality tiers, minimal, low, mid, high and ultra, each fixing resolution scale, shadow map size, point light pool, rain streak count, shadow-casting characters and the post switches bloom, ambient occlusion, depth of field, flares, grain and fast anti-aliasing.

#### Scenario: Table values
- **WHEN** the quality table is read
- **THEN** it holds the values in the five device tiers reference below

#### Scenario: Tiers are ordered
- **WHEN** the tiers are compared from minimal to ultra
- **THEN** resolution scale and shadow map size never decrease

#### Reference: Five device tiers

| Tier | Resolution scale | Shadow map | Point lights | Rain streaks | Shadow casters | Bloom |
|---|---|---|---|---|---|---|
| minimal | 0.75 | 512 | 2 | 0 | 4 | off |
| low | 0.80 | 1024 | 4 | 450 | 6 | off |
| mid | 0.85 | 1024 | 4 | 300 | 4 | on |
| high | 0.95 | 2048 | 5 | 450 | 6 | on |
| ultra | 1.00 | 2048 | 6 | 650 | 8 | on |

Ambient occlusion, depth of field, flares, grain and anti-aliasing are off in every tier.

### Requirement: Tier choice
A test run SHALL use the low tier. Otherwise a tier named in the options or the URL SHALL be used, and with the setting auto the game SHALL use ultra. The render pixel ratio SHALL be the device pixel ratio capped at 1.75 times the tier's resolution scale.

#### Scenario: Test mode
- **WHEN** the game boots with `?test=1`
- **THEN** the tier is low

#### Scenario: URL forces a tier
- **WHEN** the game boots with `?test=1&quality=ultra`
- **THEN** the tier is ultra

#### Scenario: Auto means ultra
- **WHEN** a player starts with the quality setting auto
- **THEN** the tier is ultra

#### Scenario: Pixel ratio cap
- **WHEN** the device pixel ratio is 3 on the ultra tier
- **THEN** the render pixel ratio is 1.75

### Requirement: Per-tier scene look
Each tier SHALL also set how much weather and detail a level shows: splashes, dust motes, steam vents, litter, and the switches mist, light shafts, reflection streaks, ground haze, light cookies and wall detail.

Light shafts and reflection streaks SHALL be on in every tier except minimal.

#### Scenario: Minimal is bare
- **WHEN** a level is built on the minimal tier
- **THEN** it has no splashes, motes, steam vents, litter or rain

#### Scenario: Ultra is full
- **WHEN** a level is built on the ultra tier
- **THEN** it has 580 splashes, 520 motes, 12 steam vents, 84 litter pieces and 650 rain streaks

#### Reference: Per-tier scene look

| Tier | Splashes | Motes | Steam vents | Litter | Mist | Haze, cookies, detail |
|---|---|---|---|---|---|---|
| minimal | 0 | 0 | 0 | 0 | off | off |
| low | 160 | 120 | 4 | 0 | off | off |
| mid | 280 | 220 | 6 | 32 | on | on |
| high | 440 | 380 | 10 | 60 | on | on |
| ultra | 580 | 520 | 12 | 84 | on | on |

### Requirement: Props are culled by view and shadow reach
Each frame the props view SHALL draw only the props of a kind that are within the shadow reach of the focus (about 23.4 m, the key light's shadow box stretched by its elevation) or whose bounding sphere, widened by 1 m, is inside the camera frustum. Broken props SHALL never be drawn. Instance buffers SHALL be written only when the drawn set changes.

#### Scenario: Far props are dropped
- **WHEN** a sector with 740 props is rendered with the camera at the start
- **THEN** the drawn prop count is lower than 740

#### Scenario: Shadow casters behind the camera stay
- **WHEN** a prop is behind the camera but 15 m from the focus
- **THEN** it is still drawn, so its shadow falls into view

#### Scenario: Broken props vanish
- **WHEN** a propBreak event arrives for `crate#12`
- **THEN** prop 12 is never drawn again and the total count of the level stays unchanged

#### Scenario: Unchanged view writes nothing
- **WHEN** the culling runs twice with the same camera and focus
- **THEN** the second run uploads no instance buffer

### Requirement: Adaptive resolution on very slow computers
The adaptive resolution SHALL treat a frame over 250 ms as a stall unless it is at least the third frame over 100 ms in a row. From then on such a frame SHALL count as 250 ms. A hidden tab or a level rebuild SHALL start the count of long frames again.

#### Scenario: Always long frames
- **WHEN** every frame takes 300 ms, 900 ms or 4 s
- **THEN** the factor goes down to 0.6

#### Scenario: Around the limit
- **WHEN** frames of 200 ms and 300 ms take turns
- **THEN** the factor goes down to 0.6

#### Scenario: Two stalls in a row
- **WHEN** two long frames follow each other between seconds of play on budget
- **THEN** the factor stays 1
