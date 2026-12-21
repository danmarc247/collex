## ADDED Requirements

### Requirement: Where black must remain
Within 16.0 m (horizontal, on the XZ plane) of any floor or wall cell of the level, no chasm element SHALL be drawn: no cloud, no light shaft, no pier. Every pixel there that shows neither terrain, wall, prop, actor, effect nor the floor spill of a light wall SHALL be exactly the void colour: `#000000` on the 17 dark tilesets and the tileset's `bgColor` on the 4 `whiteMode` tilesets.

#### Scenario: Distance rule in numbers
- **WHEN** the mask function is asked for distances 0, 10, 16 and 16.01 m
- **THEN** it returns exactly 0 for the first three and a value above 0 for the last

#### Scenario: Pixels inside the ring
- **WHEN** a dark sector is rendered at the lowest play pitch (36 degrees) from 6 fixed camera positions, and 576 sample pixels (a 32 by 18 grid) are taken whose view ray misses every level mesh and whose hit point on the plane y = -9.5 m lies within 16 m of a floor or wall cell
- **THEN** every such pixel is `#000000` within 2 of 255 per channel, with and without the chasm switched on

#### Scenario: High-key tilesets
- **WHEN** the same test runs on white_void
- **THEN** the pixels inside the ring equal that tileset's `bgColor` within 2 of 255, and no pixel there has the colour of a cloud

#### Reference: Where black must remain

Light walls and their floor spill belong to `landmark-light-walls` and are not chasm elements.

### Requirement: The level itself stays as it is
The wall tops, the rim and the unwalkable cells between rooms SHALL stay as `tileset-dark-floors` defines them (pure matte void). The playable floor SHALL stay solid and opaque, and no chasm element SHALL be drawn above y = -1.8 m.

#### Scenario: Floor stays solid
- **WHEN** the chasm is on and the floor material is read
- **THEN** the floor is opaque and its depth write is on, and the chasm meshes are all at or below y = -1.8 m

### Requirement: Ring size comes from the camera
The black ring `D_BLACK` SHALL be at least `CHASM_DEPTH / tan(CAMERA.pitchMin) + 2.0` metres, with `CHASM_DEPTH` the depth of the cloud plane below the floor (9.5 m) and `CAMERA.pitchMin` the lowest pitch in play (36 degrees, 13.1 m of parallax). It is set to 16.0 m. The chasm SHALL reach full strength at `D_FULL` = 26.0 m, and between the two the mask SHALL be `smoothstep(16, 26, d)`. The debug camera `low` (16 degrees) is outside this rule.

#### Scenario: Ring follows the camera
- **WHEN** a test recomputes `9.5 / tan(36 degrees) + 2.0` from `src/game/camera.ts` and the tuning file
- **THEN** the result (15.1 m) is at most `D_BLACK`, and the test fails if `pitchMin` is lowered to 30 degrees without raising `D_BLACK` to at least 18.5 m

#### Scenario: Fade values
- **WHEN** the mask is read at 18, 21 and 24 m
- **THEN** it is 0.104, 0.5 and 0.896 within 0.001

#### Scenario: Full strength
- **WHEN** the mask is read at 26 m and 60 m
- **THEN** it is 1.0 at both

### Requirement: Distance mask from the level
For each level the view SHALL build an 8-bit single-channel texture with one texel per 2.0 m covering the world bounds of the level plus 40 m on every side, each texel holding `min(distance, 40 m) / 40 x 255` where distance is the smallest horizontal distance from any point of the texel to a floor or wall cell centre ring (conservative: rounded down). Building it SHALL be deterministic and use no random draw.

#### Scenario: Conservative texels
- **WHEN** every texel is compared with `voidDistance` at its 4 corners and centre
- **THEN** the stored distance is never larger than the smallest of the five (to within one 8-bit step of 0.157 m)

#### Scenario: Repeat
- **WHEN** the mask is built twice for the same level
- **THEN** the two byte arrays are equal

### Requirement: Use and size of the mask
The cloud shader and the placement of piers and shafts SHALL read the distance mask, and a pure function `voidDistance(level, x, z)` SHALL give the same distance on the CPU. The texture SHALL be at most 64 KB for a sector of 148 by 148 cells and SHALL be disposed with the level.

#### Scenario: Size
- **WHEN** the mask of a 148 by 148 cell sector (about 160 m by 138 m) is built
- **THEN** it is 110 by 109 texels, about 12 KB, and `renderer.info.memory.textures` returns to its earlier value after the level is disposed

### Requirement: Chasm per tileset
Each of the 21 tilesets SHALL use its existing `chasmMode` with the colours, strength and number of light shafts below. Colours are shown as hex.

The cloud colour SHALL be `mix(A, B, smoothstep(0.32, 0.72, n2)) x glow x strength x mask`, with `sodium_mullion` also multiplying a black mullion grid of period 13.3 m (`fract(x x 0.075)`).

#### Scenario: Table matches the registry
- **WHEN** the 21 tileset ids are read from `TILESETS`
- **THEN** each id appears once in the second table with the same mode as its `chasmMode`, the shaft counts over the 21 tilesets add up to 14 (3 x 2 + 5 x 1 + 2 x 1 + 1 x 1), and every colour in the first table equals the constants in `undercity.ts` rounded to 8 bit

#### Scenario: Strength at the fade
- **WHEN** a cobalt_beam cloud pixel with glow 1.0 is evaluated at distance 21 m
- **THEN** its brightness is 0.42 x 0.5 = 0.21 of colour B (colour A at the dark end), and at 16 m it is exactly 0

#### Scenario: Mullion
- **WHEN** a sodium_mullion pixel is evaluated on a mullion line
- **THEN** it is black

#### Reference: Chasm per tileset

| Mode | Colour A | Colour B | Strength |
|---|---|---|---|
| cobalt_beam | #0A336B | #14739E | 0.42 |
| ink_crimson_cyan | #940D33 | #52B8C7 | 0.48 |
| sodium_mullion | #0F2E29 | #A66B24 | 0.46 |
| split_astrolabe | #243D94 | #9E661F | 0.45 |
| amber_bokeh | #612405 | #D98C14 | 0.46 |
| synaptic_bokeh | #14576B | #8C4724 | 0.42 |
| white_cloud | #C285AD | #B8AD70 | 0.32 |
| splintered_filaments | #242933 | #737A8A | 0.28 |

| Tileset | Mode | Shafts |
|---|---|---|
| corroded_noir, subdeck_media, cyanotype_vault | cobalt_beam | 2 |
| projection_sanctuary, hub_gallery, bloom_gallery, triptych_monolith, polarized_prism | ink_crimson_cyan | 1 |
| hub_foundry, sodium_lightbox | sodium_mullion | 1 |
| astrolabe_abyss | split_astrolabe | 1 |
| ferrofluid_forge, amber_dew | amber_bokeh | 0 |
| synaptic_cortex | synaptic_bokeh | 0 |
| hub_bleach, white_void, schematic_vellum, frost_monolith | white_cloud | 0 |
| hub_collapse, splintered_web, wet_room_finale | splintered_filaments | 0 |

### Requirement: Light shafts
A sector or hub SHALL show the number of light shafts of its row, with the look of the reference below. The base of every shaft SHALL stand where the mask is 1.0 (26 m or more from any floor or wall cell). All shafts SHALL be one instanced mesh and at most 3 instances. Their sway SHALL run on the frozen-when-reduced-motion clock.

#### Scenario: Count and place
- **WHEN** corroded_noir seeds 1 to 30 are built at the high tier
- **THEN** each has exactly 2 shafts, each with `voidDistance` of its base at least 26 m, 4 triangles each

#### Scenario: No shaft where none is listed
- **WHEN** ferrofluid_forge and white_void are built
- **THEN** no shaft mesh exists

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and 10 s pass
- **THEN** the sway of every shaft is unchanged

#### Reference: Light shafts

A shaft is a vertical additive beam made of 2 crossed quads, 1.2 to 2.4 m wide (from the view stream seeded by the level seed), rising from y = -9.5 m to y = +22 m, coloured colour B of the tileset, peak intensity 0.5 at y = 0 and fading to 0 at both ends, swaying plus or minus 1.5 degrees at 0.05 Hz.

### Requirement: Far piers
The far field SHALL show at most 48 hex prisms (the existing 6-sided monoliths with lit window strips, 24 triangles each), placed only where `voidDistance` at the centre is at least `22 m + half the pier width`, with their tops at y = -1.8 m or lower and a height of 16 to 26 m, deterministic from the level seed. On the 4 high-key tilesets the piers SHALL keep the existing frosted alabaster look (emissive gain 0.45, as in the existing code).

#### Scenario: Piers stay out of the ring
- **WHEN** seeds 1 to 30 are built for 3 themes
- **THEN** every pier centre is at least 22 m plus half its width from any floor or wall cell, and none is within the 16 m ring by any corner

#### Scenario: Count
- **WHEN** a level is built at the high tier
- **THEN** the pier mesh has at most 48 instances and 1152 triangles or fewer

### Requirement: Cost and tiers
A new tier switch `chasm` SHALL be `off`, `haze`, `shafts`, `full` and `full` from minimal to ultra (reference below). The chasm SHALL add at most 3 draw calls and 1200 triangles, the levelView draw-call limit of 110 SHALL still hold, and the chasm SHALL cast and receive no shadow and use no real light.

#### Scenario: Tier table
- **WHEN** the quality table is read
- **THEN** `chasm` is off, haze, shafts, full, full for minimal, low, mid, high and ultra

#### Scenario: Draw calls and triangles
- **WHEN** the fixed-camera level view test runs at the low tier (the test tier) and again with `?quality=ultra`
- **THEN** the chasm adds 1 draw call at low and at most 3 at ultra, and at most 1200 triangles

#### Scenario: Both renderers
- **WHEN** the level view test runs with `?forceWebGL=1` and on WebGPU
- **THEN** the pixel test of "Where black must remain" passes on both

#### Reference: Cost and tiers

| `chasm` | Tiers | Shows | Draw calls |
|---|---|---|---|
| `off` | minimal | nothing, pure void | 0 |
| `haze` | low | clouds only | 1 |
| `shafts` | mid | clouds and shafts | 2 |
| `full` | high, ultra | clouds, shafts and piers | 3 |

### Requirement: Cost of the cloud shader
The cloud shader SHALL read at most 2 noise values per pixel (the domain warp is a sine pair, not noise) and SHALL branch on the mask so that pixels inside the ring run no noise.

#### Scenario: Noise count
- **WHEN** the TSL graph of the cloud material is walked by a test
- **THEN** it holds at most 2 noise nodes
