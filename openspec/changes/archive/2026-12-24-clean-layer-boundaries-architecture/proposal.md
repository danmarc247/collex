# Proposal: Clean layer boundaries

## Problem

The simulation and the engine were already kept apart from the game, but nothing stopped the 3D view, the HUD and the story from importing each other. Three.js was imported in ordinary HUD files, and the view read HUD types.

## Proposal

Keep the borders that exist today and let the tools fail on a new crossing:

1. `src/sim/`: pure, deterministic simulation. No `three`, no DOM, no engine, no game.
2. `src/engine/`: renderer, audio, input and loaders. No game, no simulation.
3. `src/game/view/`: draws the world read-only. No HUD, no story.
4. `src/game/hud/`: HTML and CSS. No story; `three` only in the 3D figure's folder; view data only in the few files that read it today.
5. `src/game/story/`: neither HUD nor view.
6. `src/game/game.ts`: puts the parts together. Only the session runs simulation steps and commands.

Dependency-cruiser, the OPA policy and the import scan in `tests/unit/architecture/` hold the same rules.

## Out of Scope

- An `index.ts` for every folder and a rewrite of all deep imports (Collex-ryi).
- Moving to folders by topic ([ARCHITECTURE.md](../../../../ARCHITECTURE.md), section 11).
- Gameplay, looks, assets and packages.
