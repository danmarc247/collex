## Why

The owner asked whether the tilesets match `DESIGN.md` and `MOOD.md`, with subtle corrections where they do not. All 21 were rendered on 23 December 2026 with one fixed camera and compared with their reference images. Sixteen match. Four near-black floors look sodium brown and Bloom Gallery looks magenta where the brief asks for lilac.

The floor colours are right. On a near-black floor the player sees mostly reflected key light, and one warm lamp lit every dark tileset.

## What Changes

- Triptych Monolith, Polarized Prism, Synaptic Cortex and Outpost V name the colour and strength of their key light.
- Bloom Gallery's key moves from `#ff48c4` towards the documented lilac.
- `DESIGN.md`, `MOOD.md` and `GAMEDESIGN.md` use the word Sector and the current level cap, exposure, bloom and fill values.

## Capabilities

### New Capabilities

- `tileset-key-light` governs the colour and strength of the shadow-casting light per tileset.

## Impact

`src/game/view/level/lights`. No new asset, texture, draw call or shader. The other 16 tilesets and the reference arena keep their light. The dark reference image stays, as the owner decided (review 22).
