# world-look Specification

## Purpose

The look all regions share: tone mapping, the post stack, glow, and the models of props, enemies, bosses and weapons. Floors are defined in `tileset-dark-floors`, key lights in `tileset-key-light`, colour grades in `tileset-grading`, HUD colours and fonts in `ui-color-roles`.

## Requirements

### Requirement: One place sets tone mapping and the post stack
`LOOK` in `src/engine/look.ts` SHALL be the only place that sets tone mapping, exposure and the strength of the post effects. Contact shade is no post effect: it belongs to the light of the materials and has its values in `src/engine/contactShade.ts`. The finished picture SHALL be dithered as the last step. The quality tier decides which effects run (`quality-tiers`). The same stack SHALL compile with `?forceWebGL=1`. At rest the picture SHALL have no colour-channel split.

#### Scenario: Values
- **WHEN** `LOOK` is read
- **THEN** it holds the values of the reference below

#### Scenario: Every stage on WebGL 2
- **WHEN** a pipeline is built on the WebGL 2 fallback with every effect switched on
- **THEN** all stages from `scene` to `fxaa` compile and a frame renders without an error

#### Reference: Values
| Setting | Value |
|---|---|
| Tone mapping | ACES Filmic, exposure 1.0 |
| Bloom | strength 0.16, radius 0.14, threshold 0.96, only light above 2.4 glows |
| Contact shade | reach 0.9 m, strength 1, indirect light only (high and ultra, white floors) |
| Dithering | on, a fixed pattern of half a step |
| Grain | 0.16 (off in every tier) |
| Vignette | 0.28 |
| Colour-channel split at rest | 0 |

### Requirement: Floors do not glow
The glow of the post stack SHALL come from lamps, neon signs, screens and beams. A lit floor or fresh paint SHALL NOT lighten the dark things in front of it.

#### Scenario: Dark things on bright floors
- **WHEN** a thin dark line lies on a wide floor that is up to 2.4 times as bright as white
- **THEN** the line has a contrast of at least 6 to 1 against the floor

#### Scenario: Lamps
- **WHEN** a white, cyan or red lamp of brightness 8 stands in the dark
- **THEN** it has a visible halo, with a contrast of at least 1.5 to 1 for the white lamp and 1.2 to 1 for the coloured ones

#### Scenario: Signs and screens
- **WHEN** a neon sign or a screen of brightness 2 stands in front of a dark wall
- **THEN** it keeps its halo, with a contrast of at least 1.15 to 1, while an equally bright surface that does not shine by itself has none

### Requirement: Every place and body has a model
Each of the 21 tilesets SHALL map all eight prop kinds (`crate`, `barrel`, `barrel_red`, `dumpster`, `ac_unit`, `terminal`, `floodlight_stand`, `rubble`) to a model file that exists. The enemy model files and the 6 boss models SHALL exist too, the drone chassis and the 5 weapon models SHALL be built in code, and every pair of tileset and enemy kind SHALL resolve to a model. A boss model SHALL have at most 8,000 triangles and 2 materials.

#### Scenario: Props per tileset
- **WHEN** the props of every tileset are read
- **THEN** each has all eight kinds, and every file exists

#### Scenario: Bodies and weapons
- **WHEN** the enemy, boss and weapon tables are compared with the files on disk
- **THEN** no file is missing and no pair of tileset and enemy kind is without a model

### Requirement: Field equipment and set dressing
Weapon detailing SHALL preserve mount axes. Equipment SHALL retain its tier accents and furniture variants SHALL use the same collision footprint.

#### Scenario: Dressed sets
- **WHEN** a furnished map repeats a kit prop
- **THEN** variants can share a batch while keeping independent visibility

### Requirement: Silent transmissions
Each outpost SHALL have a silent video display with a static alternative for reduced motion. A Zone SHALL play no video: its light walls show the abstract neon picture of the Zone.

#### Scenario: Quiet screens
- **WHEN** reduced motion is enabled
- **THEN** the panel uses the still and playback stops

#### Scenario: Gallery tread
- **WHEN** a player walks through the Gallery with normal motion and active playback
- **THEN** a single patch of floor tiles shows the wall film using its decoder and the floor returns to normal when motion is reduced

#### Scenario: No film in a Zone
- **WHEN** the film of every place is looked up
- **THEN** the five outposts have one and no Zone has any

### Requirement: Movement and hazard readability
Walking figures SHALL preserve footfall phase when changing speed. The new hardware SHALL preserve all active warnings at the original batch capacities.

#### Scenario: Field motion
- **WHEN** a moving actor switches from a walk to a run
- **THEN** the new clip starts at the same fraction of its stride and discarded actions stop

#### Scenario: Drafting grid
- **WHEN** the floor alternates its hazardous squares
- **THEN** each active square has a visible plate and the plate count follows the simulation
