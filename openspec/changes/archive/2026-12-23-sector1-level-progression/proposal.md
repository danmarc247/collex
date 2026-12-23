# Proposal: Sector 01 Level Progression (`tenement` / `corroded_noir`)

> **Withdrawn on 23 December 2026, never built as written. The five wings were replaced by floors (`multi-floor-sector-descent-no-backtracking`), the 20 percent death penalty by the rule in `gameplay-rulebook`. What is still wanted lives on: destructible cover in `environmental-traps-and-destructibles`, field encounters in `npc-and-lore-generation`, the run to extraction in `sector1-vertical-slice-finish`.**

## Summary
Finish Sector 01 (`tenement` / `corroded_noir`) level pacing, room progression, environmental hazards, landmarks, and the Outpost-04 hub-to-sector loop. This establishes a fully playable, deterministic Sector I campaign slice adhering strictly to ECS simulation, TSL/Three.js rendering rules, and zero new packages.

## Scope
- **Wing Progression**: Deterministic multi-stage room generator for Sector 01 (`Entry Airlock -> Drainage Spine -> Industrial Junction -> Sump Chambers -> Boss Vault`) with seed-based layout verification and escalating pack difficulty.
- **Environmental Hazards & Storytelling**: Corroded grates, wet asphalt, coolant pools, destructible cover crates/barrels, wall intercom call-boxes, and an optional non-hostile sump-pump mechanic encounter.
- **Hub-to-Sector Loop**: Outpost-04 deployment via Gate, sector clearance, boss encounter, extraction via Exit or tactical return on death with scrip penalties, vendor restock scaling, and Sector I Ink narrative progression.

## Non-Goals
- Multiplayer, desktop builds, or offline service workers (disabled per `GAME.md`).
- Addition of any new third-party packages or non-vetted asset sources.
- Sectors beyond Sector 01 (`corroded_noir`).

## AGENTS.md Compliance
- **Simulation**: Pure logic in `src/sim/`, deterministic per seed, no `Math.random()`, `Date.now()`, or DOM/Three imports.
- **Renderer**: Three.js r187 with WebGPU renderer and WebGL 2 fallback (`?forceWebGL=1`), using only `three/webgpu`, `three/tsl`, and `three/addons/*`.
- **State**: Game state resides entirely in the ECS world (`koota`) and simulation stores; rendering never mutates state.
- **Packages & Assets**: Zero new packages; assets sourced strictly from allowed repositories noted in `assets-src/SOURCES.md`.
