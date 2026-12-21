# Proposal: Autonomous Playthrough Bot & Debug Auto-Play Mode

## Why

Manual testing of full zone runs (movement, exploration, combat, backtracking, looting, boss kill, and exit extraction) is slow and hard to repeat deterministically. Adding an autonomous playthrough bot both enables a headless Vitest full-zone playthrough suite and provides a live `AUTO-PLAY` toggle inside the Debug overlay so the owner can watch any zone play itself end-to-end.

## What Changes

1. **Headless Bot Brain (`src/sim/ai/autoplayBot.ts`):** Pure, deterministic `@yantra-core/sutra` behavior-tree + frontier backtracking over the zone `NavGrid` (no `three`, no DOM, seeded RNG only) producing standard `Actions` (`move`, `aim`, `attack`, `dodge`, `skill`, `interact`, `pickup_item`).
2. **Debug Window `AUTO-PLAY` Toggle (`src/game/hud/debug/` + `src/game/game.ts`):** Toggleable live in the Debug window, displaying current bot state (`EXPLORE` / `COMBAT` / `LOOT` / `BACKTRACK` / `EXTRACT`), target waypoint, and kill/clearance progress.
3. **Headless Full-Zone Playthrough Test Suite (`tests/unit/playthrough/autoplayZone.test.ts`):** Deterministic Vitest playthroughs verifying Zone 0 Prologue and Sector 1 zones can be cleared from spawn to exit without softlocks or stuck loops.
