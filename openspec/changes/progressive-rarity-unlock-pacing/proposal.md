# Proposal: Progressive Rarity Unlock Pacing

## Why

In `src/sim/items/tier.ts`, `src/sim/items/tuning.ts`, and `src/sim/economy/index.ts`, Tiers 3–5 are immediately available at Level 1 from normal enemy drops, hub vendors, and vending gambles, flattening campaign progression across Sector Zero's five Installments and Endless Stacks. Enforcing strict campaign rarity gates, deterministic pity protection, boss first-kill milestones, vendor tier caps, and escalating drop presentation ensures each Installment and Endless tier feels earned.

## What Changes

- **Campaign Rarity Unlock Gates (`src/sim/items/`)**: Gate `tierWeights`, `rollTier`, and `rollDrops` by campaign Installment / level band, drop source (`mob`, `elite`, `boss`, `capstone`, `rare_chest`, `stacks`), `friction` (Entropy), and Act V finale completion across Installments I–V and Endless Stacks.
- **Deterministic Pity & Boss First-Kill Milestones (`src/sim/`)**: Add ECS-tracked, `SaveData`-persisted dry-spell pity counters and per-boss first-kill milestone flags using `sim.rng.loot` (zero `Math.random()` or wall-clock timers).
- **Vendor & Gamble Tier Gating (`src/sim/economy/`)**: Cap `restock()` (`merchant`, `gaffer`, `supervisor`) and `gamble()` (`vending`) tiers to the player's highest unlocked campaign rarity tier.
- **Escalating Drop Beams, Audio & Callouts (`src/game/view/fx/`, `src/engine/audio/`, `src/game/hud/`)**: Scale beam height/intensity/pulse monotonically across Tiers 1–6, emit distinct tier drop audio stingers and first-unlock chimes, and show Tier 3+ world callouts and HUD tier-discovery toasts.

## Capabilities

### New Capabilities
- `progressive-rarity-pacing`: Campaign-gated rarity tier unlocks (Installments I–V + Endless Stacks), deterministic dry-spell pity protection, boss first-kill tier milestones, vendor/gamble tier gating, and escalating per-tier drop beams, audio, and callouts.

### Modified Capabilities
- None.

## Out of Scope

- Rebalancing base stat curves, affix value ranges, calibration limits, or salvage yields (`item-stats`).
- Adding new npm packages, 3D drop box models, or external audio packs (uses existing `koota`, `zod`, `pure-rand`, `three/webgpu`, `three/tsl`, `zzfx`, `tone`).
- Multiplayer trading or server-side drop tables (`GAME.md`).

## Impact

- **Simulation (`src/sim/`)**: `items/{types,tuning,tier,drops}.ts`, `economy/{index,tuning}.ts`, `systems/{combat,flow,props,loot}.ts`, `traits.ts`, `events.ts`, `save.ts`, `summary.ts`, `debugSandbox.ts`.
- **Presentation (`src/engine/`, `src/game/`)**: `game/view/fx/{drops,fx-tuning,worldText,index}.ts`, `engine/audio/sounds.ts`, `game/hudSync.ts`, `game/hud/`.
- **Tests**: New unit and browser tests for progressive rarity pacing; existing ungated rulebook loot-tier assertions in `tests/unit/rulebook/loot-tiers.test.ts` updated to reflect campaign gating.
