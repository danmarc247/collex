## Why

Owner, 30 Dec 2026: "generate more images with ComfyUI, more videos with ComfyUI, more textures with many of the generative tools like Processing and Pure Data, triple check for new amazing sound effects with ChucK and Csound." The local AILAB tools were used for only a few assets. Most pictures repeat, and every effect sound is built from the same two parts, a ZzFX tone and filtered noise.

## What Changes

- New still pictures (ComfyUI, Ming Image) and silent moving pictures (ComfyUI, LTX-2.5) for light walls, signs, screens and transmissions, per Zone.
- New surface patterns made with Processing, Pure Data, NodeBox, signed distance fields, grammars and Material Maker.
- Recorded effect sounds rendered offline with Csound, ChucK, Pure Data and SuperCollider, played by a sample path next to the present generated sounds.
- Three checks for every sound before it replaces an old one, and a review place where old and new can be compared.

## Capabilities

### New Capabilities

- `generated-media`: pictures, films and patterns from local generative tools: origin, licence, palette, size.
- `recorded-sounds`: effect sounds rendered offline, how they are checked and played.

## Impact

`assets-src/`, `public/assets/{transmissions,murals,sounds}`, `src/engine/audio/`, `src/game/view/level/{pictures,transmissions}`, skills `assets-sourcing` and `game-audio`. No music: that stays with the owner's loops. No Blender until the owner lifts the pause.
