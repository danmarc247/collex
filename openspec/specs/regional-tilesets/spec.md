# regional-tilesets Specification

## Purpose

Give each region a consistent visual identity across its levels.

## Requirements

### Requirement: What a tileset decides
A regional tileset SHALL fix, for the whole level, its label, white-mode flag, background, fog colour and density, ambient scale, floor pattern, wall style, chasm backdrop, enemy treatment, two accent colours, floor, wall, wall-top and wall-edge tints, wall height scale and terrace step. It SHALL change look only, never the level data or the simulation.

#### Scenario: Complete record
- **WHEN** any tileset is read
- **THEN** every field above is set and its id equals its key

#### Scenario: Simulation unchanged
- **WHEN** the same level is shown with two different tilesets
- **THEN** the simulation summaries after the same steps are equal

### Requirement: Twenty-one tilesets
The game SHALL define 21 tilesets: 5 hubs and 16 sector tilesets, grouped in 5 sectors.

#### Scenario: Count
- **WHEN** the tileset registry is read
- **THEN** it holds 21 entries and every id of the table is among them

#### Scenario: White biomes
- **WHEN** the tilesets with white mode are listed
- **THEN** they are hub_bleach, white_void, schematic_vellum and frost_monolith

#### Reference: Twenty-one tilesets

| Sector | Hub | Sector tilesets |
|---|---|---|
| I | projection_sanctuary | corroded_noir, subdeck_media, cyanotype_vault |
| II | hub_foundry | sodium_lightbox, ferrofluid_forge, amber_dew |
| III | hub_gallery | bloom_gallery, triptych_monolith, polarized_prism |
| IV | hub_bleach | white_void, schematic_vellum, frost_monolith |
| V | hub_collapse | splintered_web, astrolabe_abyss, synaptic_cortex, wet_room_finale (final stage) |

### Requirement: Which tileset a level gets
A level that names its tileset, as every campaign Zone does, SHALL use it. Otherwise the tileset SHALL follow from the level's theme, seed and depth: hubs cycle through the five hub tilesets by depth, tenement picks subdeck_media for an even seed and corroded_noir for an odd one, foundry picks ferrofluid_forge for an even seed and sodium_lightbox for an odd one, and stacks picks entry (depth plus seed and 255) modulo 14 of the fixed rotation below. Any other theme SHALL use corroded_noir.

#### Scenario: Hub at depth 0
- **WHEN** the hub level is shown
- **THEN** the tileset is projection_sanctuary

#### Scenario: Tenement by seed parity
- **WHEN** a tenement level has seed 8, and another has seed 9
- **THEN** their tilesets are subdeck_media and corroded_noir

#### Scenario: Stacks rotation
- **WHEN** a stacks level has depth 1 and seed 7
- **THEN** the index is 8 and the tileset is triptych_monolith

#### Scenario: Same level, same tileset
- **WHEN** the choice is made twice for the same level
- **THEN** the result is the same

#### Reference: Which tileset a level gets

The stacks rotation: splintered_web, bloom_gallery, white_void, astrolabe_abyss, synaptic_cortex, schematic_vellum, amber_dew, cyanotype_vault, triptych_monolith, polarized_prism, frost_monolith, ferrofluid_forge, subdeck_media, wet_room_finale.

### Requirement: URL override
A `tileset` URL parameter that names an existing tileset SHALL force that tileset on every level of the session. An unknown id SHALL be ignored.

#### Scenario: Forced
- **WHEN** the URL has `tileset=white_void`
- **THEN** every level uses white_void

#### Scenario: Unknown
- **WHEN** the URL has `tileset=nothing`
- **THEN** the normal choice applies
