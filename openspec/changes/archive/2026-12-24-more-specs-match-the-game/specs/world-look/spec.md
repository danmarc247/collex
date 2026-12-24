## MODIFIED Requirements

### Requirement: Every place and body has a model
Each of the 21 tilesets SHALL map all eight prop kinds (`crate`, `barrel`, `barrel_red`, `dumpster`, `ac_unit`, `terminal`, `floodlight_stand`, `rubble`) to a model file that exists. The enemy model files and the 6 boss models SHALL exist too, the drone chassis and the 5 weapon models SHALL be built in code, and every pair of tileset and enemy kind SHALL resolve to a model. A boss model SHALL have at most 8,000 triangles and 2 materials.

#### Scenario: Props per tileset
- **WHEN** the props of every tileset are read
- **THEN** each has all eight kinds, and every file exists

#### Scenario: Bodies and weapons
- **WHEN** the enemy, boss and weapon tables are compared with the files on disk
- **THEN** no file is missing and no pair of tileset and enemy kind is without a model
