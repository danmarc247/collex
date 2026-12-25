# Design: Ace Collision, Anti-Stuck Physics & Progressive In-Game Field Guide

## 1. Core Collision, Ring-2 Hex Checks & Depenetration
- `src/sim/systems/collide.ts`:
  - Restrict the `ALL_FREE` fast-path in `resolve()` and `circleFree()` to `r <= HEX_R`. When `r > HEX_R` (e.g., bosses at `1.1 m`), inspect all hexes within axial/world range `Math.ceil((r + HEX_R) / HEX_ROW)` so diagonal Ring-2 walls/pillars are resolved smoothly with zero clipping.
  - Add `recoverToNearestWalkable(nav, pos, r)`: when `resolve()` finishes its passes still overlapping a blocked cell (`blocked(nav, col, row) || !circleFree(nav, pos.x, pos.z, r)`), BFS outward from the clamped cell to the nearest cell with `nav.walk[c] === 1 && circleFree(nav, cx, cz, r)` (falling back to nearest `nav.walk[c] === 1` center + `resolve()`). Also guard spawn in `enterLevel.ts` and idle overlap in `player.ts`.
- `src/sim/systems/player.ts` & `src/sim/systems/skills/delivery.ts`:
  - Call `projectTangentialSlide(vel.x, vel.z, pushX, pushZ)` after `moveCircle` when `!dodging` and pushed by wall/prop contact, updating facing from projected velocity.
  - Suppress normal ground velocity integration in `playerStep` while a `delivery === 'dash'` skill is active, and update `Velocity`, `P.speed`, and `P.stillSteps = 0` from dash displacement.
  - Gate melee arcs, radial/cone/dash skill hits, Mirror Clause echoes, `propsInArc`, `strikeHazardsInArc`, and `explosionStep` with `lineOfSight(sim.nav, sim.level, ...)`.
- `src/sim/systems/clickDirection.ts` & `src/sim/world/nav.ts`:
  - Invalidate `moveField` whenever `sim.nav.walkRevision` changes.
  - Use `clearLane(sim.nav, x, z, goal.x, goal.z, PLAYER.radius)` for direct-steer shortcuts instead of `lineOfSight`.
  - Support `roomyOnly` in `fillField` / `clickDirection` so player click-to-move never routes through unpassable `0.62 m` pinches, and stop cleanly when a blocked/corner click makes no forward progress.

## 2. Enemy, Boss, Projectile, Drop & Level-Gen Anti-Stuck
- `src/sim/systems/tactics.ts`: Never fall through to `sim.nav.dist` when `bossDirection()` returns `false` for `understudy`; gate direct-seek (`dist < 3`) on `isLineClear(sim.nav, ...)`; validate `flank` and `rally_pack` targets with `walkable` + `isLineClear`.
- `src/sim/systems/enemies/roaming.ts`: Require `isLineClear(sim.nav, a.x, a.z, b.x, b.z)` in `buildCorridorWaypoints()`.
- `src/sim/systems/enemies/strike.ts` & `src/sim/systems/projectiles.ts`: Gate enemy melee/arc/slam/boss hits and projectile-to-target hits with `lineOfSight`, and clamp muzzle spawns inside clear space.
- `src/sim/systems/enemies/separation.ts`: Size grid from `hexWorldBounds(sim.nav.w, sim.nav.h)` and use `SEP_CELL = 2.5`.
- `src/sim/systems/loot.ts`, `sectorBehaviourKit.ts`, `sector3Behaviours.ts`, `level/builder.ts`, `npcs.ts`: Enforce `isLineClear` + nearest-walkable fallback on `spawnDrops`, `circleFree` + `isLineClear` on `summonAround`, full circle radius `r + HEX_R` on Monolith Warden `raiseBarrier()`, `roomySteps` pinch rejection in `LevelBuilder.canBlock()`, and walkable snapping for hub crew spawns.

## 3. Progressive In-Game Field Guide (`[H]`)
- `src/sim/systems/guideProgress.ts`: Pure deterministic evaluator mapping `GuideSignals` (onboardingStage, prologue step, scene, skills, ailments, boss, level, sectorsCleared) + `previouslyUnlocked` + `{ testMode }` -> `{ unlockedIds, newlyUnlockedIds }` across all 8 `docs/wiki/*.md` articles.
- `src/engine/bindings.ts`, `overlayMachine.ts`, `hudKeys.ts`, `controlsHelp.ts`: Add `guide: ['KeyH']` and persistent `'guide'` overlay (`TOGGLE_GUIDE`).
- `src/game/hud/guide/{articles,panel,toast,guide.css}`: Lazy-loaded via dynamic `import()` on first open so boot bundle gzip stays under 960 KB. Renders `docs/wiki/*.md?raw` + WebP illustrations in a two-column modal with category rail, unread dots, clickable internal links, `"Show all entries"` toggle, and a non-modal `"NEW GUIDE ENTRY"` status pill (suppressed in `?test=1`). Persists `guide:unlocked:<id>` / `guide:seen:<id>` in `SharedAccountLedger.unlockedCodexIds`.
