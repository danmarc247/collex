# Proposal: Enemy support roles

## Why

All 16 regional rosters come from one template (`src/sim/enemies/ecology.ts`): the same 15 species, renamed, on 5 base behaviours. Sector II adds four. No normal enemy protects, heals, summons or holds ground. Every pack is therefore solved the same way, and there is never a reason to pick a target first.

## What Changes

- Four new roles: shield carrier, repairer, caller and turret.
- A pack has at most one support enemy, and it is recognisable by shape and by a line to those it helps.
- One new role per Zone from Zone 2 to Zone 5. Zone 1 has none.

## Capabilities

### New Capabilities
- `enemy-support-roles`: behaviour, limits and introduction of the roles.

### Modified Capabilities
- None.

## Out of scope

- Affixes for elites (the change `rare-enemy-affix-system` was withdrawn on 23 December 2026).
- The special enemies of Sectors III to V (`Collex-qca0`, `sector4-*`, `sector5-*`).
- New models: existing actor models and materials are reused.

## Owner decision, 21 Dec 2026

All four roles are wanted, none in Zone 1. The look of each is signed off from a clip.

## Impact

- `src/sim/enemies/ecology.ts`, `src/sim/ai/`, `src/sim/systems/enemies.ts`, `src/sim/level/placement.ts`, `src/game/view/actors/`, `src/engine/audio/`.
- No new package or asset source.
