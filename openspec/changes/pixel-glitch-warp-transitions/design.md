# Design: Pixel-Glitch Warp Transitions

## Architecture & Systems
- `src/engine/look.ts`: Add `uFade` uniform and TSL post-processing nodes for pixelation and horizontal glitch-slice distortion during Zone warp transitions.
- Bypass condition: short-circuit the TSL node graph or set `uFade = 0` instantly when `?test=1` or `prefers-reduced-motion` is active.

## Skills Applied
- `threejs-webgpu-tsl`
- `game-feel`
- `verify-game`
