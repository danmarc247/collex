## MODIFIED Requirements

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
