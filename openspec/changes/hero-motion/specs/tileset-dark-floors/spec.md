## MODIFIED Requirements

### Requirement: The drawing never looks like an attack
Attack warnings are filled shapes with a rim of at least 10 cm. Coloured ink on the vellum SHALL therefore only be strokes thinner than 3 cm and SHALL cover at most 1 % of the sheet. The sheet SHALL stay white, so that dark figures and figures struck to dark ink stand out.

#### Scenario: Arcs are no warnings
- **WHEN** the coloured pixels of the colour map are measured
- **THEN** they cover at most 1 % of the sheet, and no coloured spot is 5 pixels (3 cm) wide and high

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the vellum floor and of its crimson ink
- **THEN** its outline keeps a contrast of at least 3 to 1

#### Scenario: The sheet stays white
- **WHEN** the colour map is measured
- **THEN** its darkest hundredth is ink, and nine tenths of it are within a tenth of its mean brightness
