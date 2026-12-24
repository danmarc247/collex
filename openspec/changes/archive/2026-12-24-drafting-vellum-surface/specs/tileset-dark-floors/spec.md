## ADDED Requirements

### Requirement: Drafting vellum of Schematic Vellum and Outpost IV
The floor and the walls of `schematic_vellum` and `hub_bleach` SHALL share the surface set `forge_drafting_vellum`, computed by a script of the project: white paper grain, thin graphite geometry, and crimson and cyan projection arcs in relief. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scan it replaces. No other tileset SHALL load it.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** exactly `schematic_vellum` and `hub_bleach` use `forge_drafting_vellum`, each for floor and walls

#### Scenario: Seamless and small
- **WHEN** the three pictures of the set are measured
- **THEN** each is 1024 x 1024, the mean step across the outer edges is at most 2 of 255 levels larger than between the pixels beside them, and together they are smaller than 575,502 bytes

### Requirement: The drawing never looks like an attack
Attack warnings are filled shapes with a rim of at least 10 cm. Coloured ink on the vellum SHALL therefore only be strokes thinner than 3 cm and SHALL cover at most 1 % of the sheet. The sheet SHALL stay white, so that dark figures and figures struck deep red stand out.

#### Scenario: Arcs are no warnings
- **WHEN** the coloured pixels of the colour map are measured
- **THEN** they cover at most 1 % of the sheet, and no coloured spot is 5 pixels (3 cm) wide and high

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the vellum floor and of its crimson ink
- **THEN** its outline keeps a contrast of at least 3 to 1

#### Scenario: The sheet stays white
- **WHEN** the colour map is measured
- **THEN** its darkest hundredth is ink, and nine tenths of it are within a tenth of its mean brightness
