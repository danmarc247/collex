> **Artifact State:** `HISTORICAL / COMPLETED` (as of 2026-12-21). Snapshot walkthrough of the Sector 1 polish & isolation wave; all open follow-ups listed inside were subsequently decomposed, implemented, and closed (`Collex-3xc9`, `Collex-r6t6`, `Collex-7wiw`).

# Walkthrough: Sector 1 Polish Finish Line & Main-Game / Sector-Hub-Zone Isolation

## Summary

Executed the complete plan from [sector1_polish_and_module_isolation_plan.md](file:///Users/daniel/.gemini/antigravity/brain/e6abfe87-1db0-44c0-9485-a1240b3d42a4/sector1_polish_and_module_isolation_plan.md) across two parallel waves with strict disjoint file ownership.

---

## 1. Main-Game / Sector-Hub-Zone Plugin Isolation (`src/sim/content/` + `.dependency-cruiser.cjs`)

- **Content Plugin Contracts & Registry:**
  - Created [contracts.ts](file:///Users/daniel/Documents/Collex/src/sim/content/contracts.ts) (`SectorModule`, `HubModule`, `ZoneModule`, `SectorHudSummary`) and [registry.ts](file:///Users/daniel/Documents/Collex/src/sim/content/registry.ts) (`registerSectorModule`, `getSectorModule`, `listSectorModules`, `getHubModule`, `getZoneModule`, `registerSectorStepHandler`, `registerSectorOps`).
  - Added thin adapters for all 5 Sectors under `src/sim/content/adapters/sector1Adapter.ts`–`sector5Adapter.ts` registered once via [registerBuiltInSectors.ts](file:///Users/daniel/Documents/Collex/src/sim/content/registerBuiltInSectors.ts) and [boot.ts](file:///Users/daniel/Documents/Collex/src/game/boot.ts).
- **Decoupled Core Sim & Game:**
  - [create.ts](file:///Users/daniel/Documents/Collex/src/sim/create.ts), [step.ts](file:///Users/daniel/Documents/Collex/src/sim/step.ts), [save.ts](file:///Users/daniel/Documents/Collex/src/sim/save.ts), [flow.ts](file:///Users/daniel/Documents/Collex/src/sim/systems/flow.ts), [hudSync.ts](file:///Users/daniel/Documents/Collex/src/game/hudSync.ts), and [game.ts](file:///Users/daniel/Documents/Collex/src/game/game.ts) no longer import any concrete `sector1..5`, `hub_*`, or `prologueCorridor` module directly.
  - Added generic `sectorProgressById` save map in [save.ts](file:///Users/daniel/Documents/Collex/src/sim/save.ts) with 100% backward-compatible round-trip migration for legacy `sector1Progress`/`sector2Progress`/`sector3Progress` saves.
- **Automated Architectural Guardrails:**
  - Added `core-sim-no-direct-sector-hub-zone-imports` (`severity: 'error'`) and `core-game-no-direct-sector-imports` (`severity: 'error'`) in [.dependency-cruiser.cjs](file:///Users/daniel/Documents/Collex/.dependency-cruiser.cjs).
  - Verified in [sectorRegistry.test.ts](file:///Users/daniel/Documents/Collex/tests/unit/content/sectorRegistry.test.ts) (`7/7` PASS): a brand-new mock `sector6` plugin flows through `createSim`, `step`, `toSave`/`applySave`, and `getHudSummary` with **zero edits to core files**.

---

## 2. Sector 1 Polish Finish Line

- **Autonomous Playthrough Bot & Debug `AUTO-PLAY` (`Collex-sph1` closed):**
  - Implemented pure deterministic [autoplayBot.ts](file:///Users/daniel/Documents/Collex/src/sim/ai/autoplayBot.ts) (`EXPLORE`/`COMBAT`/`LOOT`/`BACKTRACK`/`EXTRACT` with hex BFS pathfinding and stall recovery) and wired the live `AUTO-PLAY` toggle + telemetry tab in [autoplayTab.ts](file:///Users/daniel/Documents/Collex/src/game/hud/debug/autoplayTab.ts), [debugAtlas.ts](file:///Users/daniel/Documents/Collex/src/game/hud/debugAtlas.ts), and [game.ts](file:///Users/daniel/Documents/Collex/src/game/game.ts).
  - [autoplayZone.test.ts](file:///Users/daniel/Documents/Collex/tests/unit/playthrough/autoplayZone.test.ts) (`3/3` PASS) proves Zone 0 Prologue clears end-to-end deterministically (all 3 enemies killed, guaranteed White drop picked up & equipped, East Exit reached, identical `summaryHash` across runs).
- **Live Combat, Boss, Affix, Drop & Furniture Audio Event Bridge:**
  - Wired live `aggro`, `hurt`, `attack`, `phase`, `boss:death`, and `affix` event emission in [combat.ts](file:///Users/daniel/Documents/Collex/src/sim/systems/combat.ts) and complete `resolveSound()` / `coverDestroyed` / 12-affix routing in [sounds.ts](file:///Users/daniel/Documents/Collex/src/engine/audio/sounds.ts).
  - Verified in [liveCombatAudioBridge.test.ts](file:///Users/daniel/Documents/Collex/tests/unit/audio/liveCombatAudioBridge.test.ts) (`5/5` PASS; `125/125` across audio/fx/combat suites).
- **OpenSpec Archival (`Collex-u6v` closed):**
  - Archived all **28** `✓ Complete` OpenSpec changes cleanly into `openspec/changes/archive/2026-12-21-*`.

---

## 3. Verification Results

- `npm run architecture:check`: **0 errors, 0 warnings** (`491` modules, `2,186` dependencies — including both new isolation rules).
- `npm run typecheck`: **0 errors**.
- `npx biome check src/`: **0 errors, 0 warnings**.
- `npx vitest run tests/unit/content/sectorRegistry.test.ts tests/unit/audio/liveCombatAudioBridge.test.ts tests/unit/playthrough/autoplayZone.test.ts`: **15 / 15 PASS**.
- `npm run build`: **PASS**.
