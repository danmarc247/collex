# Proposal: Sector 01 Common, Elite & Rare Enemies

## Goal
Finish all common enemies (`standin`, `runner`, `drone`, `enforcer`, `heretic`), elite/rare enemy packs with guaranteed affixes (`Thermal Slag`, `Arc-Charged`, `Corrosive Leak`, `Armored Carapace`, `Pack Commander`), and deterministic enemy-affix behaviors in Sector 01 (`tenement` / `corroded_noir`), adhering strictly to ECS architecture, fixed-step simulation, and test-driven development.

## Scope
1. **Common Enemy Roster**: 5 distinct enemy types (`standin`, `runner`, `drone`, `enforcer`, `heretic`) with unique silhouettes, role stats (HP, speed, attack range, attack cooldown), and squad pack tactics.
2. **Rare & Elite Variants**: Guaranteed affix modifiers (Thermal Slag, Arc-Charged, Corrosive Leak, Armored Carapace, Pack Commander) granting 2.6x HP, 1.4x damage, 1.2x radius, visual rim/icon callout, and boosted rewards.
3. **Pack Ecology & Pacing**: Mixed melee/ranged squads, aggro propagation, and telegraphing rules ensuring zero off-screen instant-hits.
4. **Simulation & View Integration**: Pure deterministic logic in `src/sim/enemies/` & `src/sim/ai/`, rendering sync in `src/game/view/actors/`, and automated unit/browser tests.

## Non-Goals
- Multiplayer synchronization (offline single-player deterministic).
- Procedural level generation outside Sector 01 map bounds.
- New packages (uses existing Koota ECS, Zod, Three.js TSL).

## AGENTS.md Compliance
- `src/sim` imports neither Three.js nor the DOM.
- Simulation fixed-step (1/60s), deterministic per seed and input list (`no Math.random()`, `Date.now()`, or frame delta).
- Renderer uses `three/webgpu`, `three/tsl`, `three/addons/*`.
- All spec scenarios have corresponding unit/browser tests.
