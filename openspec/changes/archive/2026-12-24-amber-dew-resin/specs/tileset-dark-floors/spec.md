## ADDED Requirements

### Requirement: Resin of Amber Dew
The floor and the walls of `amber_dew` SHALL share the surface set `forge_amber_resin`, computed by a script of the project: espresso-black resin with cavities, honey-gold drops in relief and spore heads with radial filaments. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scan it replaces. No other tileset SHALL load it.

Gold SHALL stay an accent on dark ground, and nothing in the dry floor SHALL move or flash.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** exactly `amber_dew` uses `forge_amber_resin`, for floor and walls, and it loads neither `ph_metal_plate` nor any other floor or wall set

#### Scenario: Seamless and small
- **WHEN** the three pictures of the set are measured
- **THEN** each is 1024 x 1024, the step across the outer edges is less than twice the step across the lines beside them, and together they are smaller than 400,594 bytes

#### Scenario: Gold is an accent
- **WHEN** the colour map is measured
- **THEN** golden pixels cover between 3 % and 15 % of it, and half of the map is darker than a third of its mean brightness

#### Scenario: Drops shine, resin does not
- **WHEN** the roughness of the set is measured
- **THEN** the golden drops are smoother than the dry resin by at least 0.2

#### Scenario: The floor stands still
- **WHEN** the dry floor material of `amber_dew` is examined
- **THEN** its colour, roughness, relief and light depend on no time value

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the resin floor
- **THEN** its outline keeps the contrast that markers have on every other floor

#### Scenario: No extra draw calls
- **WHEN** the same view of Amber Dew is drawn with the terrazzo and with the resin
- **THEN** the number of draw calls and triangles is equal
