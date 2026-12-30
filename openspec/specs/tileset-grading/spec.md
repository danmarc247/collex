# tileset-grading Specification

## Purpose

One colour grade per tileset, how it is computed and how it fades between levels. Regular play has used the grades at a restrained blend since 2026-12-25; the full grades are for reviews and test previews.

## Requirements

### Requirement: One grade per tileset, as data
The game SHALL define one grade record for each of the 21 tileset ids (`TILESET_IDS`: 5 hubs and 16 sector zones) in a single table, keyed by id, in `src/game/view/level/grades.ts`, with the fields, limits and values of the reference below. A tint of `#000000` means "no tint" and its `split` SHALL be 0.

#### Scenario: Every tileset has a grade and no grade is orphaned
- **WHEN** the keys of the grade table are compared with `TILESET_IDS`
- **THEN** both lists hold the same 21 ids, once each

#### Scenario: Numbers stay inside the limits
- **WHEN** every record is read
- **THEN** every number lies inside the limits above, `split` is 0 wherever both tints are `#000000` or the record's `shadowTint` is `#000000`, and exactly 8 records have `bleach` above 0 (corroded_noir, sodium_lightbox, splintered_web, wet_room_finale, subdeck_media, ferrofluid_forge, hub_collapse, triptych_monolith)

#### Scenario: Tilesets differ from each other
- **WHEN** the 21 records are compared two by two
- **THEN** no two records are equal, and the 16 sector zones have at least 10 distinct saturation values

#### Reference: One grade per tileset, as data

Table A (core grade), values as written:

| Tileset | lift r g b | gain r g b | gamma | saturation |
|---|---|---|---|---|
| projection_sanctuary | 0.000 0.004 0.006 | 0.96 1.02 1.04 | 1.00 | 1.05 |
| hub_foundry | 0.006 0.003 0.000 | 1.04 1.00 0.92 | 1.00 | 1.00 |
| hub_gallery | 0.004 0.000 0.008 | 1.00 0.96 1.06 | 1.00 | 1.05 |
| hub_bleach | 0.030 0.030 0.034 | 1.00 1.00 1.00 | 0.95 | 0.80 |
| hub_collapse | 0.000 0.000 0.000 | 0.98 0.98 1.00 | 1.10 | 0.55 |
| corroded_noir | 0.000 0.001 0.003 | 0.98 0.99 1.02 | 1.08 | 0.70 |
| subdeck_media | 0.000 0.004 0.008 | 0.96 1.00 1.04 | 1.00 | 0.90 |
| sodium_lightbox | 0.005 0.004 0.000 | 1.04 1.00 0.90 | 1.04 | 0.85 |
| ferrofluid_forge | 0.008 0.002 0.000 | 1.08 0.98 0.86 | 1.06 | 0.95 |
| splintered_web | 0.000 0.000 0.000 | 0.98 1.00 1.02 | 1.12 | 0.45 |
| bloom_gallery | 0.004 0.000 0.010 | 1.00 0.94 1.08 | 1.00 | 1.10 |
| white_void | 0.026 0.024 0.028 | 1.00 0.99 1.00 | 0.95 | 0.85 |
| astrolabe_abyss | 0.000 0.002 0.010 | 0.94 0.98 1.08 | 1.00 | 1.00 |
| synaptic_cortex | 0.004 0.002 0.000 | 1.04 1.00 0.94 | 1.06 | 0.85 |
| schematic_vellum | 0.020 0.020 0.016 | 1.00 1.00 0.98 | 0.96 | 0.70 |
| amber_dew | 0.010 0.004 0.000 | 1.08 1.00 0.82 | 1.00 | 1.05 |
| cyanotype_vault | 0.000 0.004 0.013 | 0.88 0.98 1.12 | 1.00 | 0.95 |
| triptych_monolith | 0.000 0.000 0.000 | 1.00 1.00 1.00 | 1.12 | 0.30 |
| polarized_prism | 0.008 0.000 0.003 | 1.04 0.96 1.00 | 1.04 | 1.10 |
| frost_monolith | 0.022 0.026 0.032 | 0.98 1.00 1.04 | 0.96 | 0.80 |
| wet_room_finale | 0.000 0.000 0.000 | 1.00 1.00 1.00 | 1.15 | 0.35 |

Table B (toning and finish):

| Tileset | shadowTint | highlightTint | split | bleach | vignette | bloomTint |
|---|---|---|---|---|---|---|
| projection_sanctuary | #0A2A33 | #FFE9F0 | 0.25 | 0 | 0.28 | #7FF5EA |
| hub_foundry | #2A1604 | #FFD9A0 | 0.30 | 0 | 0.28 | #FFC070 |
| hub_gallery | #1A0E33 | #E6DCFF | 0.25 | 0 | 0.28 | #C0A4FF |
| hub_bleach | #D8E2F0 | #FFFFFF | 0.12 | 0 | 0.20 | #FFFFFF |
| hub_collapse | #000000 | #F0F0F2 | 0 | 0.10 | 0.34 | #FF6A80 |
| corroded_noir | #04101A | #E6E8EC | 0.20 | 0.30 | 0.32 | #E6E8EC |
| subdeck_media | #061622 | #CFE6F5 | 0.25 | 0.12 | 0.30 | #8CCBEE |
| sodium_lightbox | #1A1004 | #FFE2B0 | 0.25 | 0.20 | 0.30 | #FFC878 |
| ferrofluid_forge | #2A0F04 | #FFB070 | 0.35 | 0.10 | 0.32 | #FF8040 |
| splintered_web | #05070A | #F0F2F5 | 0.12 | 0.15 | 0.36 | #F0F2F5 |
| bloom_gallery | #140A28 | #E0D4FF | 0.30 | 0 | 0.30 | #B088FF |
| white_void | #E6E0EA | #FFFFFF | 0.10 | 0 | 0.20 | #F0E0F0 |
| astrolabe_abyss | #040C22 | #FFE6BE | 0.35 | 0 | 0.30 | #A8C0FF |
| synaptic_cortex | #0C0A10 | #FFE4B0 | 0.25 | 0 | 0.30 | #E4C694 |
| schematic_vellum | #E8E4DC | #FFFFFF | 0.10 | 0 | 0.20 | #FFFFFF |
| amber_dew | #1C0E02 | #FFD890 | 0.35 | 0 | 0.30 | #FFB840 |
| cyanotype_vault | #021030 | #DCE8F5 | 0.35 | 0 | 0.32 | #7AA8E8 |
| triptych_monolith | #000000 | #F2F2F5 | 0 | 0.10 | 0.34 | #F2F2F5 |
| polarized_prism | #200608 | #D8F8F4 | 0.30 | 0 | 0.30 | #FF5068 |
| frost_monolith | #D8E0EE | #FFF2D8 | 0.15 | 0 | 0.22 | #FFE0A0 |
| wet_room_finale | #060204 | #F5F5F7 | 0.15 | 0.20 | 0.34 | #FF3858 |

| Field | Type | Limits |
|---|---|---|
| `lift` | 3 numbers | 0 to 0.04 |
| `gain` | 3 numbers | 0.8 to 1.2 |
| `gamma` | number | 0.9 to 1.2 |
| `saturation` | number | 0.2 to 1.15 |
| `shadowTint`, `highlightTint`, `bloomTint` | hex | |
| `split` | number | 0 to 0.5 |
| `bleach` | number | 0 to 0.35 |
| `vignette` | number | 0.2 to 0.42 |

### Requirement: White tilesets are lifted
A tileset with `whiteMode: true` SHALL have every lift channel at or above 0.015 and gamma below 1; a tileset with `whiteMode: false` SHALL have every lift channel at or below 0.015 and gamma at or above 1.

#### Scenario: White tilesets are lifted, dark ones are not
- **WHEN** the 4 records with `whiteMode: true` (hub_bleach, white_void, schematic_vellum, frost_monolith) and the 17 others are compared
- **THEN** the 4 have lift at or above 0.015 on every channel and gamma below 1, and the 17 have lift at or below 0.015 on every channel and gamma at or above 1

### Requirement: Grade maths and order
One grade step SHALL turn a scene-linear colour `c` (before tone mapping) into a graded colour with the seven steps of the reference below, in that order. Hex tints SHALL be read as sRGB and converted to linear once, when the grade is set. A reference implementation of the same maths in plain TypeScript (`src/engine/grade.ts`) SHALL exist and the shader SHALL match it.

#### Scenario: Neutral grade changes nothing
- **WHEN** the neutral grade (lift 0, gain 1, gamma 1, saturation 1, split 0, bleach 0) is applied to the inputs 0, 0.0002, 0.18, 1 and 4 on each channel
- **THEN** every output equals its input within 0.000001

#### Scenario: Worked example, corroded_noir
- **WHEN** the linear mid grey (0.18, 0.18, 0.18) is graded with the corroded_noir record
- **THEN** after steps 1 to 4 the colour is about (0.2015, 0.2034, 0.2085), after step 5 about (0.190, 0.205, 0.227), and the final colour is about (0.198, 0.209, 0.224), each within 0.004 of the reference implementation

#### Scenario: Black stays black
- **WHEN** the linear colour (0, 0, 0) is graded with any of the 17 records whose lift is at most 0.015
- **THEN** the output is at most 0.015 on every channel, and for corroded_noir, splintered_web and wet_room_finale it is at most 0.004 on every channel

#### Scenario: Toning keeps brightness
- **WHEN** the linear colour (0.05, 0.05, 0.05) is graded with ferrofluid_forge but with step 6 off and saturation 1
- **THEN** the luma of the output is within 3 per cent of the luma after step 3, and the colour is warmer than grey

#### Scenario: Shader matches reference
- **WHEN** a test scene shows three flat patches with linear values 0.02, 0.18 and 0.9 under each of 3 chosen grades (corroded_noir, amber_dew, white_void) and the post stack output is read back
- **THEN** each patch equals the reference implementation after tone mapping within 2 of 255 per channel

#### Reference: Grade maths and order

1. `c = c * gain`
2. `c = c + lift * (1 - clamp(c, 0, 1))` per channel
3. `c = pow(max(c, 0), 1 / gamma)`
4. `l = dot(c, (0.2126, 0.7152, 0.0722))` and `c = l + (c - l) * saturation`
5. split-tone: `ws = 1 - smoothstep(0, 0.35, l)`, `wh = smoothstep(0.35, 1, l)`, `c = mix(c, l * T / luma(T), split * ws)` with `T` the linear shadow tint, then the same with the highlight tint and `wh`
6. bleach bypass: `l` taken again from `c`, `c = mix(c, vec3(max(l + (l - 0.18) * 0.6, 0)), bleach)`
7. `c = max(c, 0)`

### Requirement: One step, no recompile
The post stack SHALL apply the grade as one step named `grade` in `Pipeline.steps`, after `dof` (when present) and before `vignette`, built from `three/tsl` nodes with the grade held in uniforms. Switching from one tileset's grade to another SHALL change only uniform values. The step SHALL use no texture read, no render target, no extra pass and no noise function, and SHALL run on every quality tier, including minimal and with `?forceWebGL=1`.

#### Scenario: Step order
- **WHEN** a pipeline is built for the mid tier
- **THEN** `steps` lists `grade` once, after `bloom` and before `vignette`

#### Scenario: Same cost as no grade
- **WHEN** a fixed scene is rendered with the grade step and with `createPipeline(..., { grade: false })`
- **THEN** `renderer.info.render.drawCalls` is equal in both runs, and `steps` differs by exactly the entry `grade`

#### Scenario: Level change does not recompile
- **WHEN** the level changes from corroded_noir to white_void
- **THEN** no node graph is rebuilt and `renderer.info.memory.programs` is unchanged

#### Scenario: Both renderers
- **WHEN** the test hooks boot with `?test=1&tileset=corroded_noir&forceWebGL=1` and again on the WebGPU path
- **THEN** both apply the grade step and the patch test above passes on each

### Requirement: Crossfade on level change
While the grades are on and a level loads, the grade in use SHALL move from the previous level's grade to the new one over 0.9 s (54 fixed steps of 1/60 s) with the ease `u = smoothstep(0, 1, k / 54)`, every number (and each tint in linear colour) interpolated linearly by `u`. The fade SHALL be driven by simulation time, never by `Date.now()` or frame delta.

#### Scenario: Midpoint
- **WHEN** a fade from corroded_noir (saturation 0.70) to subdeck_media (saturation 0.90) has run 27 steps
- **THEN** the saturation in use is 0.80 within 0.001, and after 54 steps it is 0.90

### Requirement: No crossfade in test mode
In test mode (`?test=1`) the new grade SHALL apply at once.

#### Scenario: Test mode
- **WHEN** a level loads with `?test=1`
- **THEN** the grade in use equals the target grade on the next frame, and two runs with the same seed produce the same screenshot

### Requirement: Level load during a crossfade
If a level loads during a crossfade, the new fade SHALL start from the values in use at that moment.

#### Scenario: Interrupted fade
- **WHEN** a second level load starts at step 20 of a fade and the values in use are v
- **THEN** the second fade starts from v and no value jumps by more than 0.001 in that step

### Requirement: Three restrained effects, with a ceiling
Beyond lift, gain, gamma and saturation, the grade step SHALL contain exactly three effects: split-tone (step 5), bleach bypass (step 6) and bloom tint (the bloom glow term multiplied by the linear `bloomTint` before it is added, only when bloom is on). The step SHALL NOT contain scanlines, moire, waves, noise, blur, extra samples of the scene, per-pixel loops or branches on pixel values.

#### Scenario: Only three effects
- **WHEN** the step's source is checked by a test for imports of noise, `rgbShift`, `film`, `lensflare`, `dof`, `fxaa` and any texture node
- **THEN** none is imported by `src/engine/grade.ts`

#### Scenario: Bloom tint needs bloom
- **WHEN** the minimal tier (no bloom) renders corroded_noir
- **THEN** `steps` has `grade` and no `bloom`, and no node of the bloom tint exists

### Requirement: Cost of the grade step
The whole grade step, bloom tint included, SHALL cost at most 40 arithmetic nodes per pixel and 0 texture reads, counted in the TSL graph by a test. Per-tileset vignette strength SHALL replace the constant `LOOK.vignette` as a uniform, at no added node.

#### Scenario: Cost count
- **WHEN** the nodes of the `grade` step are counted by a test that walks the TSL graph
- **THEN** there are at most 40 arithmetic nodes and no texture node

#### Scenario: Vignette strength per tileset
- **WHEN** hub_bleach (0.20) and wet_room_finale (0.34) are graded
- **THEN** the corner pixel of a flat mid grey frame is darker by 20 per cent and 34 per cent respectively, within 0.02

### Requirement: Regular play uses a restrained grade
In regular play (`!testMode`) the game SHALL apply the active tileset's colour grade at a restrained blend (`0.65` toward the tileset record) and SHALL disable grading when `?grade=0` is present. A review SHALL use the full tileset grade only when it asks for it (`graded`).

#### Scenario: Regular play
- **WHEN** a player enters any Zone or outpost in regular play without `?grade=0`
- **THEN** per-tileset grading is enabled (restrained blend) and `?grade=0` disables it

### Requirement: Grades in test mode
In test mode the full grades SHALL be on with `?grade=1` or with `?tileset=<id>`, and off with `?grade=0`.

#### Scenario: Test preview
- **WHEN** a sector loads with `?test=1&tileset=cyanotype_vault`
- **THEN** the grade in use is the cyanotype_vault record, and with `&grade=0` added it is the neutral grade

### Requirement: Neutral grade for title, map and reference
The title scene, the world map view and the reference level (`theme: 'reference'`) SHALL use the neutral grade in every case, so their golden screenshots and reference exposure guard do not change.

#### Scenario: Reference level
- **WHEN** the reference level renders with `?test=1&scene=reference`
- **THEN** the grade in use is the neutral grade and the existing golden screenshot still matches

### Requirement: Exposure bands per class
Each grade SHALL carry the band of mean luminance (of 255, on the fixed-camera reference capture of that tileset) that its capture must fall in: 25 to 80 for the 4 dark hubs, 20 to 90 for the dark sector zones, 175 to 235 for the 4 white tilesets. Clipped pixels SHALL stay under 1 per cent and crushed pixels under 4 per cent on dark tilesets.

#### Scenario: Dark sector band
- **WHEN** the fixed-camera capture of corroded_noir (`?test=1&seed=7&scene=sector&tileset=corroded_noir&forceWebGL=1`) is measured
- **THEN** its mean luminance is between 20 and 90 and clipped pixels are under 1 per cent

#### Scenario: White band
- **WHEN** the capture of white_void is measured
- **THEN** its mean luminance is between 175 and 235 of 255

#### Scenario: Gallery
- **WHEN** the review gallery is produced
- **THEN** it holds one before and one after capture per tileset at the same camera, 42 images, and the exposure numbers of each

#### Reference: Exposure bands per class

These bands govern graded captures. The exposure guard in `GAME.md` applies only to the reference hero shot.
