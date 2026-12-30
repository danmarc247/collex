## MODIFIED Requirements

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
