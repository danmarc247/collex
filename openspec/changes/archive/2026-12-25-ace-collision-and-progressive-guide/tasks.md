# Tasks

- [x] 1.1 Harden core collision, Ring-2 hex wall checks, BFS nearest-walkable depenetration, player tangential wall-slide, dash movement sync, click-to-move anti-stuck, and player melee/skill wall-LOS (`collide.ts`, `player.ts`, `clickDirection.ts`, `nav.ts`, `enterLevel.ts`, `skills/delivery.ts`, `mirrorClause.ts`) with TDD tests.
- [x] 1.2 Harden enemy, boss, projectile, drop, barrier, NPC, and level-generation collision & anti-stuck (`tactics.ts`, `roaming.ts`, `strike.ts`, `separation.ts`, `projectiles.ts`, `loot.ts`, `sectorBehaviourKit.ts`, `sector3Behaviours.ts`, `props.ts`, `hazardStrikes.ts`, `builder.ts`, `npcs.ts`) with TDD tests.
- [x] 1.3 Implement pure deterministic progressive Field Guide unlock evaluator (`guideProgress.ts`) and wire `guide` (`KeyH`) binding, `overlayMachine` `'guide'` overlay, `hudKeys.ts`, and `controlsHelp.ts` with unit tests.
- [x] 1.4 Build lazy-loaded two-column Progressive Field Guide overlay (`src/game/hud/guide/*`), Action Dock & Pause unread badges, `SharedAccountLedger.unlockedCodexIds` persistence, and non-modal `"NEW GUIDE ENTRY"` pill (suppressed in `?test=1`) with unit tests.
