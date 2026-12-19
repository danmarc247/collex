# Design: Codex, Bestiary & Sector Lore Archive

## Architecture & Systems
- **Simulation (`src/sim/codex.ts`)**: Pure deterministic tracking of enemy kill counts, affix encounters, item discoveries, and lore logs. Pure state stored in ECS/save structures.
- **UI (`src/game/hud/CodexOverlay.ts`)**: HTML/CSS editorial >=12px interface conforming to game styling, bound via zustand / NanoEvents store.
- **Engine (`src/engine/CodexManager.ts`)**: Handles persistence loading/saving via `idb-keyval`.

## AGENTS.md Compliance
- Follows all architectural rules: pure simulation logic, strict ECS separation, HTML/CSS HUD overlay.
