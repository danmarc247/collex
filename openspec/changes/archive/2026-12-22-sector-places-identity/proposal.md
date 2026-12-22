## Why

Outposts II to V and the zones of Sectors II to V shared landmarks and one ambience with the city of Sector I: rain on asphalt in the White Void, the patch bay of Outpost-04 in the foundry. The three zone bosses of Sector I all played the sounds of one boss.

## What Changes

- 17 landmarks, one per later outpost and zone and one for the last map, each with its own painted mural.
- Two ambience layers per later outpost and zone, and a table that says how much of the shared city sound each place keeps.
- Own telegraph, attack, phase and death sounds for the three zone bosses of Sector I; notice, hit and step sounds for the shared boss body.
- A test that fails when a file, landmark, model, sound, ambience, greeting or intercom named by Sectors I to V is missing.

## Capabilities

### New Capabilities
- `sector-places-identity`: landmarks, ambience and boss sounds that belong to one place, and the completeness check.

## Out of scope

- Own models and clips for the named enemies of Sectors II to V: they wait for the per-enemy budget (`Collex-gbjj`).
- Music: supplied by the owner.

## Impact

- New: `scripts/forge-sector-landmarks.mjs`, `public/assets/landmarks/*`, `src/engine/audio/placeAmbience.ts`, `src/engine/audio/sector1BossSounds.ts`.
- Changed: `src/engine/audio/{api,engine,index,layers,sounds}.ts`, `src/engine/assets/residencyManifest.ts`.
- Wiring in the view, the game loop and the simulation: one line each in `murals.ts`, `landmarkAnchor.ts`, `game.ts` and `bossChoreography.ts`.
- Look and sound need the owner's sign-off.
