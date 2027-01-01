## MODIFIED Requirements

### Requirement: Mural in view
Every light wall (16 lit tilesets and 4 non-emissive ink tilesets) SHALL show its own Zone-graded mural in `public/assets/murals/`, generated with Ming Image 0.2 Design (`scripts/media/generate.mjs`) and graded to the palette of its Zone (`scripts/media/grade.mjs`). Lit walls SHALL fill the panel from the top of the room's wall to the top of the panel and stay dark below that; ink walls SHALL draw their non-emissive plate inside the hairline frame on the black slab with `brightness: 0`.

#### Scenario: Seven murals
- **WHEN** the mural and plate files of all 20 tilesets that carry a light wall are collected (replacing the earlier seven shared procedural murals)
- **THEN** they are 20 distinct files (16 lit murals and 4 non-emissive ink plates), each exists in `public/assets/murals/`, and each is recorded in `assets-src/SOURCES.md`
