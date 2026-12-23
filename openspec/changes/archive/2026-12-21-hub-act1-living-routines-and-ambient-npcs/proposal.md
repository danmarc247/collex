# Proposal: Hub Sector 1 Living Routines and Ambient NPCs

## Problem
Outpost-04 (`projection_sanctuary`) currently feels static and uninhabited during early exploration loops, lacking the sense of an active, hard-scrabble extraction hub. Players miss the emergent flavor of crew members carrying out routine maintenance duties and reacting dynamically to the protagonist's proximity.

## Solution
Implement a deterministic living routines and ambient NPC system for Outpost-04 using pure-sim `@yantra-core/sutra` and `yuka` waypoint schedules:
1. **Named Hub Triad Routines**: `Pell Hargreave`, `Dr. Maren Solis`, and `Vesper Kroll` execute deterministic waypoint schedules (sorting crates, inspecting optics, logging rotunda consoles) that smoothly pause and orient toward K-04 when approached within 3.5 meters.
2. **Ambient Outpost Crew**: Three non-vendor background crew members (sump sweeper, off-shift runner on bench, crate courier) follow shift-dependent idle and patrol cycles.
3. **Diegetic Hub Barks**: Proximity-triggered barks via `tracery-grammar` + Ink hooks, rendered through `WorldTextLayer` with strict cooldowns, maintaining 100% grounded hard sci-fi tone at `kband == 0` with zero film-set terms and subtle deadpan slips at higher `know()`.

## Capabilities
- `hub-living-npcs`
