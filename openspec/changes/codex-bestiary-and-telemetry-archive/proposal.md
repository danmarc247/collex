# Proposal: Codex, Bestiary & Sector Lore Archive

## Overview
Introduce an in-game Codex & Archive system (`codex-bestiary-and-telemetry-archive`) providing:
1. **Bestiary**: Enemy weaknesses, kill counts, and rare affixes seen.
2. **Weapon & Relic Codex**: Discovered armaments, lore descriptions, and upgrade telemetry.
3. **Sector Lore Archive**: Collected data logs, audio transcripts, and environmental telemetry.
4. **Persistent Save-State Unlocks**: Unlocks stored via `idb-keyval` with readable >=12px editorial UI overlaying the Three.js viewport.

## Out of Scope
- Multiplayer synchronization of codex unlocks.
- 3D model inspection spinners (handled via 2D UI panels and card grids).

## Packages & Asset Sources
- Uses existing `idb-keyval` for persistent save state. No new packages required.
