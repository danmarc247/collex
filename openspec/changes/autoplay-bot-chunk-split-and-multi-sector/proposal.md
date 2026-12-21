# Proposal: Autoplay Bot Chunk Split & Multi-Sector Playthrough Coverage

## Why

1. `vite build` currently emits `[INEFFECTIVE_DYNAMIC_IMPORT]` for `src/game/hud/debug/autoplayTab.ts` because `src/game/game.ts` and `src/game/hud/debugAtlas.ts` statically import its CustomEvent bridge constants while `debugAtlas.ts` dynamically imports `mountAutoplayTab`.
2. `src/sim/ai/autoplayBot.ts` currently verifies Zone 0 and basic Sector 1 exploration, but does not yet steer around Sector 2 Foundry floor hazards (`act2FoundryHazards`) or verify multi-sector boss-arena engagement deterministically.

## What Changes

1. **Split Event Bridge (`src/game/hud/debug/autoplayBridge.ts`):** Move the lightweight CustomEvent names/types out of `autoplayTab.ts` into `autoplayBridge.ts` so `autoplayTab.ts` is 100% lazy-loaded with zero Vite `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings.
2. **Hazard-Aware & Boss-Aware Autoplay (`src/sim/ai/autoplayBot.ts`):** Add deterministic hazard-cell avoidance and boss-telegraph dodge heuristics (pure sim, zero `three`/DOM).
3. **Multi-Sector Playthrough Tests (`tests/unit/playthrough/autoplayZone.test.ts`):** Add deterministic Sector 2 Foundry zone playthrough test verifying hazard-aware exploration, combat, and identical `summaryHash`.
