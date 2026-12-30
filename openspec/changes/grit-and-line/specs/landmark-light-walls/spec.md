## MODIFIED Requirements

### Requirement: Kind and tint per tileset
Each tileset SHALL have exactly one entry in `LIGHT_WALLS` with its kind, tint, brightness and flicker, as in the reference table below. Above the minimal tier, the light walls of a Zone SHALL also carry the abstract neon picture of that Zone: as ink on the lit mural, or in its two hues on the black slab of a white Zone.

#### Scenario: Table is complete
- **WHEN** the table is compared with `TILESET_IDS`
- **THEN** it has the 21 ids once each, 16 light kinds (scan, plain, fall, triptych), 4 ink and 1 none, and every light entry's mural file exists

#### Scenario: High-key tilesets get ink
- **WHEN** the tilesets with `whiteMode: true` are read
- **THEN** all 4 of them have kind `ink` and none of them emits light

#### Scenario: Kind changes only constants
- **WHEN** the materials of a scan wall and a fall wall are built without the picture of a Zone
- **THEN** they use the same node graph and differ only in uniform values, so one shader program serves both

#### Scenario: Picture of the Zone on its wall
- **WHEN** the light walls of a Zone and of an outpost are built
- **THEN** the wall of the Zone carries the drawing of that Zone and the wall of the outpost carries none

#### Reference: Kind and tint per tileset

- `scan`: the mural times vertical stripes of period 0.12 m, duty 0.5, minimum brightness 0.45.
- `plain`: the mural alone.
- `fall`: the mural scrolling down at 0.35 m/s.
- `triptych`: three panels divided by two black mullions 0.3 m wide.
- `ink`: no light, a slab of `#0A0A0C` with a hairline frame 0.05 m wide, `#F4F4F6`, inset 0.4 m.
- `none`: no light wall.

| Tileset | Kind | Tint | Brightness | Flicker |
|---|---|---|---|---|
| projection_sanctuary | fall | #18E0D0 | 1.5 | steady |
| hub_foundry | scan | #E89830 | 1.4 | steady |
| hub_gallery | plain | #9C74E4 | 1.5 | steady |
| hub_bleach | ink | none | 0 | none |
| hub_collapse | triptych | #B7CDDD | 0.76 | steady |
| corroded_noir | scan | #E6E8EC | 1.3 | dropout |
| subdeck_media | plain | #5CAED8 | 1.2 | steady |
| cyanotype_vault | plain | #DCE8F5 | 1.2 | steady |
| sodium_lightbox | scan | #E4E8EC | 1.4 | dropout |
| ferrofluid_forge | fall | #C84E14 | 1.1 | steady |
| splintered_web | scan | #F0F2F5 | 1.3 | dropout |
| bloom_gallery | plain | #B088FF | 1.5 | steady |
| triptych_monolith | triptych | #F2F2F5 | 1.6 | steady |
| polarized_prism | fall | #18E0D0 | 1.4 | steady |
| white_void | ink | none | 0 | none |
| astrolabe_abyss | plain | #E6ECF4 | 1.3 | steady |
| synaptic_cortex | plain | #E4C694 | 1.2 | steady |
| schematic_vellum | ink | none | 0 | none |
| amber_dew | plain | #C87D1A | 1.2 | steady |
| frost_monolith | ink | none | 0 | none |
| wet_room_finale | none | none | 0 | none |

`wet_room_finale` has none because the finale landmark of `six-boss-archetypes` fills that role.
