# quality-tiers Specification

## Purpose

Adapt rendering cost and scene detail to the device.

## Requirements

### Requirement: Five device tiers
The game SHALL define five quality tiers, minimal, low, mid, high and ultra, each fixing the values of the reference tables. Contact shade (ambient occlusion in the material light) SHALL be on in high and ultra and off up to mid; depth of field, flares and grain SHALL be off in every tier. No tier SHALL run both MSAA and FXAA. The renderer SHALL have no MSAA of its own; the scene pass SHALL take its samples from the tier.

#### Scenario: Table values
- **WHEN** the quality table is read
- **THEN** it holds the values in the five device tiers reference below

#### Scenario: Tiers are ordered
- **WHEN** the tiers are compared from minimal to ultra
- **THEN** resolution scale and shadow map size never decrease

#### Scenario: One anti-aliasing per tier
- **WHEN** any tier is read
- **THEN** it does not have MSAA samples above 0 and FXAA on together

#### Scenario: Scene pass samples follow the tier
- **WHEN** a pipeline is built with 0 and then with 4 MSAA samples on a renderer created with antialias
- **THEN** the scene pass render target has 0 and then 4 samples

#### Scenario: Contact shade by place
- **WHEN** a level is entered on the high or ultra tier
- **THEN** contact shade is drawn on white floors and skipped on dark floors

#### Reference: Five device tiers

| Tier | Resolution scale | Shadow map | Point lights | Rain streaks | Shadow casters | Bloom | Contact shade |
|---|---|---|---|---|---|---|---|
| minimal | 0.75 | 512 | 2 | 0 | 4 | off | off |
| low | 0.80 | 1024 | 4 | 450 | 6 | off | off |
| mid | 0.85 | 1024 | 4 | 300 | 8 | on | off |
| high | 0.95 | 2048 | 5 | 450 | 12 | on | on |
| ultra | 1.00 | 2048 | 6 | 650 | 16 | on | on |

| Tier | MSAA samples | FXAA | Pixel ratio cap | Device pixels | Frame budget |
|---|---|---|---|---|---|
| minimal | 0 | off | 1.00 | 1,000_000 | 16.6 ms |
| low | 0 | on | 1.25 | 1,400,000 | 16.6 ms |
| mid | 0 | on | 1.50 | 2,100,000 | 16.6 ms |
| high | 4 | off | 1.75 | 2,200,000 | 8.3 ms |
| ultra | 4 | off | 1.75 | 2,500,000 | 8.3 ms |

Each tier fixes resolution scale, shadow map size, point light pool, rain streak count, shadow-casting characters, the post switches bloom, ambient occlusion, depth of field, flares, grain and fast anti-aliasing, the scene pass MSAA samples, a pixel ratio cap, a device-pixel budget and a frame budget.

### Requirement: Tier choice
A tier named in the URL SHALL be used, also in a test run. Otherwise a test run SHALL use the test frame, and a normal run the tier named in the options. With the setting auto the game SHALL start from ultra and lower it by the reference below; an unknown value lowers nothing. The base pixel ratio SHALL be the device pixel ratio, capped by the tier's pixel ratio cap and by the square root of its device-pixel budget over the canvas's CSS pixel count, times the tier's resolution scale.

#### Scenario: Test mode
- **WHEN** the game boots with `?test=1`
- **THEN** the tier is low with 4 MSAA samples, and the pixel ratio on a 2x display is 1.4

#### Scenario: URL forces a tier
- **WHEN** the game boots with `?test=1&quality=ultra`
- **THEN** the tier is ultra

#### Scenario: Auto means ultra
- **WHEN** a player starts with the setting auto on WebGPU with 8 GB and 10 cores
- **THEN** the tier is ultra

#### Scenario: Auto on the fallback
- **WHEN** a player starts with the setting auto on the WebGL 2 fallback
- **THEN** the tier is mid or lower

#### Scenario: Pixel ratio cap
- **WHEN** the device pixel ratio is 3 on the ultra tier and the canvas is 400 x 800 CSS pixels
- **THEN** the base pixel ratio is 1.75

#### Scenario: Big screen
- **WHEN** the ultra tier renders a 2560 x 1440 CSS pixel canvas on a 2x display
- **THEN** the base pixel ratio is below 1.1 and the frame has at most 2,500,000 device pixels

#### Reference: Tier choice

Test frame: the low tier's content with 4 MSAA samples, no FXAA and a pixel ratio cap of 1.75 with no pixel budget.

| Auto lowers to | When |
|---|---|
| mid | the WebGL 2 fallback |
| low | 2 GB of device memory or 2 cores or fewer |
| mid | 4 GB or 4 cores or fewer |
| high | below 8 GB or 8 cores |

### Requirement: Per-tier scene look
Each tier SHALL also set how much weather and detail a level shows: splashes, dust motes, steam vents, litter, and the switches reflection streaks and wall detail.

Reflection streaks SHALL be on in every tier except minimal. Marks on the floor that tell the player something SHALL have the same number of places in every tier, and attack warnings SHALL keep their places when other marks fill the rest.

#### Scenario: Minimal is bare
- **WHEN** a level is built on the minimal tier
- **THEN** it has no splashes, motes, steam vents, litter or rain

#### Scenario: Ultra is full
- **WHEN** a level is built on the ultra tier
- **THEN** it has 580 splashes, 90 motes, 12 steam vents, 84 litter pieces and 650 rain streaks

#### Scenario: Warnings on every tier
- **WHEN** other marks fill the floor marks of any tier while attack warnings are shown
- **THEN** every attack warning is still drawn

#### Reference: Per-tier scene look

| Tier | Splashes | Motes | Steam vents | Litter | Wall detail |
|---|---|---|---|---|---|
| minimal | 0 | 0 | 0 | 0 | off |
| low | 160 | 90 | 4 | 0 | off |
| mid | 280 | 90 | 6 | 32 | on |
| high | 440 | 90 | 10 | 60 | on |
| ultra | 580 | 90 | 12 | 84 | on |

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

### Requirement: Adaptive resolution
Outside test mode the game SHALL scale the base pixel ratio by an adaptive factor between 0.6 and 1. The factor SHALL follow the smoothed frame interval (weight 0.1 per frame) against the larger of the tier's frame budget and the measured display refresh interval. It SHALL step down by a factor of 0.85 after 0.65 s above 1.1 times that budget, and step up by 0.05 after 4 s below 1.08 times it. Test mode SHALL keep the factor at 1.

#### Scenario: On budget
- **WHEN** frames arrive every 16.7 ms for 30 s on the mid tier
- **THEN** the factor stays 1

#### Scenario: A 60 Hz display on ultra
- **WHEN** frames arrive every 16.7 ms on a tier with an 8.3 ms budget
- **THEN** the factor stays 1

#### Scenario: Slow frames
- **WHEN** frames arrive every 33 ms for 1 s after 2 s on budget
- **THEN** the factor is 0.85

#### Scenario: Floor
- **WHEN** frames arrive every 40 ms for 30 s
- **THEN** the factor is 0.6

### Requirement: Adaptive resolution hysteresis
A step down within 10 s of a step up SHALL double the wait before the next step up, to at most 32 s. A frame interval over 250 ms, a hidden tab or a level rebuild SHALL reset the history without a step.

#### Scenario: Recovery and backoff
- **WHEN** the factor stepped up to 0.9 and slow frames step it down within 10 s
- **THEN** no step up happens in the next 6 s on budget, and one happens within the 3 s after

#### Scenario: Stall
- **WHEN** one frame interval is 2000 ms
- **THEN** the factor does not change

### Requirement: Actors exist only near the focus
The actors view SHALL build an enemy or corpse figure only within 30 m of the focus and SHALL return a figure beyond 36 m to the rig pool. A figure beyond the 30 m hide distance SHALL be out of the scene graph, and so SHALL the skeleton of every figure whose body is drawn through the shared batches. The player, drones, vendors and death dissolves SHALL keep working.

#### Scenario: Far enemies are not built
- **WHEN** a level has one enemy 5 m from the focus and 40 enemies 60 m away
- **THEN** the view holds one enemy figure

#### Scenario: Figures return with the focus
- **WHEN** the focus moves to the 40 far enemies and back twice
- **THEN** the view holds 40 and then 1 enemy figures, and the second round trip creates no new rig

#### Scenario: Hidden figures leave the graph
- **WHEN** an enemy's figure is 33 m from the focus
- **THEN** the figure is kept but none of its skinned meshes is in the scene

#### Scenario: Batched figures cost no scene nodes
- **WHEN** 40 enemies stand near the focus
- **THEN** the view holds 40 enemy figures and none of their skeletons is in the scene
