# Proposal: Sector IV — Blueprint & Bleached Space

Cover Sector IV (`BLUEPRINT & BLEACHED SPACE`), introducing Outpost Hub `hub_bleach` (operators, shop, recipes, calibration) and all 3 high-key white-mode zones:
1. `white_void` (white floors, a glare flash)
2. `schematic_vellum` (blueprint floors, a drafting grid with safe squares)
3. `frost_monolith` (ice, a cryo field that fills the chill meter)

## Out of Scope
- Multiplayer networking and dedicated server deployment.
- Desktop electron packaging or offline PWA service worker setup.
- Procedural level generators beyond the fixed/deterministic layout for these 3 zones and hub.

## Packages & Assets
- No new packages added (uses existing Three.js, koota ECS, Zustand HUD store).
- Assets sourced in accordance with `assets-sourcing` and `GAME.md`.
