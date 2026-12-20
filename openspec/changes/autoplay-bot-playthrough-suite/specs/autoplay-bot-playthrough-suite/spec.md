# Autonomous Playthrough Bot & Debug Auto-Play

## ADDED Requirements

### Requirement: Deterministic headless playthrough bot in pure sim
`src/sim/ai/autoplayBot.ts` SHALL drive player `Actions` deterministically from `Sim` state (combat, dodge, loot pickup, frontier exploration, stall backtracking, and exit extraction) with zero `three` or DOM imports.

#### Scenario: Autoplay bot clears Zone 0 Prologue from spawn to exit deterministically
- **WHEN** `runAutoplayZone` executes on Zone 0 (`seed = 7`) in headless Vitest
- **THEN** the bot defeats all 3 enemies, picks up the guaranteed White drop, reaches the East Exit within step budget, and produces identical summary hashes on repeated runs

### Requirement: Live Debug Window AUTO-PLAY toggle
The Debug overlay SHALL expose an `AUTO-PLAY` toggle that hands live control to `stepAutoplayBot(sim)` and displays current bot state, allowing instant manual reclaim when toggled off.

#### Scenario: Toggling AUTO-PLAY in Debug switches control cleanly without errors
- **WHEN** `AUTO-PLAY` is enabled and stepped in a combat zone then disabled
- **THEN** the player moves/engages autonomously while enabled and immediately returns to manual input when disabled
