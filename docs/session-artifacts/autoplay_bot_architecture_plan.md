> **Artifact State:** `IMPLEMENTED / ARCHIVED` (as of 2026-12-21). Core bot (`Collex-sph1`) and lazy chunk split + Sector 2 support (`Collex-r6t6`) are shipped and closed. Kept for architectural reference only — do not re-implement.

# Autonomous Playthrough Bot & Debug Auto-Play Architecture Plan

> [!IMPORTANT]
> **Dual-Purpose Design Goal:** One pure, deterministic `src/sim/bot/` brain that drives **both** (1) headless 60 Hz Vitest playthrough verification suites across Zone 0 and Sector 1–3 multi-floor descents and (2) a live **Debug Window `AUTO-PLAY`** controller with real-time 3D observation and instant manual override.

---

## 1. Framework Evaluation & Architectural Recommendation

Collex already ships with `koota@0.6.6`, `@yantra-core/sutra@1.8.0`, `yuka@0.7.8`, `xstate@5.33.5`, `flatbush@4.10.0`, and a custom 6-neighbour hex `NavGrid` (`src/sim/nav.ts`). Any bot architecture in `src/sim/` must obey **AGENTS.md Rules 4 & 5** and `.dependency-cruiser.cjs`:
- Zero `three`, zero DOM, zero imports from `src/engine/` or `src/game/`.
- 100% deterministic per seed at fixed `1/60 s` steps (zero `Math.random()`, zero `Date.now()`, zero wall-clock timers).
- Zero circular dependencies (`npm run architecture:check` stays 0 errors / 0 warnings).

### Installed Library Trade-off Matrix

| Library / System | Strengths in Collex | Limitations for Auto-Play Bot | Verdict |
|---|---|---|---|
| **`@yantra-core/sutra`** (`src/sim/ai/sutraRules.ts`) | Declarative, zero-allocation priority rule tree (`tree.tick(ctx, out)`). Already used for enemy tactics. Easy to inspect/log active intent. | Stateless per tick; not suited for multi-step pathing or visited-grid memory. | **USE** for top-level **Mode Arbitration** (`BotIntent` priority tree). |
| **`yuka`** (`src/sim/ai/yukaAgent.ts`) | `YukaSteering` is already wrapped as allocation-free deterministic `seek`/`arrive`/`flee`/`separate`. | `Think`/`GoalEvaluator` allocates per-goal objects; `EntityManager` is $O(n^2)$; `WanderBehavior` calls `Math.random()`. | **USE `YukaSteering` ONLY** for local combat kiting/strafing & pack separation. Skip `Think`/`EntityManager`. |
| **Hex `NavGrid`** (`src/sim/nav.ts`) | Exact 6-neighbour walkability (`nav.walk`), fast Dial's algorithm `fillField`, `descend`, and `lineOfSight`. Already matches collision & solid props 1:1. | Single `nav.dist` field is owned by enemy chase toward player. | **USE** with a dedicated bot-owned `Uint16Array` flowfield for frontier exploration, backtracking, loot, and exit pathing. |
| **`xstate@5`** | Great for coarse UI/overlay flows (`overlayMachine.ts`). | High per-tick actor/snapshot overhead for 36,000+ tick headless playthroughs. | **SKIP** in `src/sim/bot/`; unnecessary overhead at 60 Hz. |
| **`flatbush`** (`src/sim/spatial/flatbushIndex.ts`) | Fast static Hilbert R-tree. | Dynamic enemies/drops move every tick (<60 entities per floor); rebuilding per tick costs more than a single Koota query pass. | **SKIP** for per-tick queries; direct Koota queries (`sim.world.query(...)`) are faster and allocation-free. |

### Recommended Architecture: Zero-Bloat Deterministic Hybrid (`src/sim/bot/`)

No new npm packages are needed. The bot is a pure headless controller that reads `Sim` and writes a standard `Actions` struct (`moveX`, `moveZ`, `aimX`, `aimZ`, `attack`, `dodge`, `interact`, `skill1..4`, `commands`) fed directly into `step(sim, actions)`—meaning the bot exercises **the exact same player input pipeline as a human**.

```mermaid
flowchart LR
    Sim["Sim State (Koota World + Level + NavGrid)"] --> Percept["1. Perception Snapshot (perception.ts)"]
    Percept --> Sutra["2. Sutra Intent Tree (brain.ts)"]
    Sutra --> Nav["3. Frontier & Room Nav (exploration.ts)"]
    Sutra --> Combat["4. Combat, Dodge & Boss (combat.ts)"]
    Sutra --> Gear["5. Loot & Gear Scorer (loot.ts)"]
    Nav --> Actions["Actions (move, aim, attack, dodge, skill1..4, interact, commands)"]
    Combat --> Actions
    Gear --> Actions
    Actions --> Step["step(sim, actions) @ 60Hz"]
```

### Module Layout (`src/sim/bot/`)

All bot logic lives under `src/sim/bot/` (zero `three`/DOM, zero `src/game` imports):
- `src/sim/bot/types.ts` — `BotMode`, `BotIntent`, `BotConfig`, `BotState`, `BotTelemetry`, `BotHudSnapshot`.
- `src/sim/bot/perception.ts` — Pure read-only `perceive(sim, botState)` producing `BotPerception`.
- `src/sim/bot/exploration.ts` — Visited hex fog-of-war tracker, frontier BFS flowfield (`fillField`), room-graph backtracking, straggler targeting, and stuck-recovery state machine.
- `src/sim/bot/combat.ts` — Target prioritization, weapon-aware kiting/strafing via `YukaSteering`, telegraph/projectile dodge solver, skill caster, stim trigger, and 3-phase boss invuln handling.
- `src/sim/bot/loot.ts` — Deterministic gear upgrade scorer (`scoreItem`), manual `pickup_item` + `equip` + `assign_skill` automation.
- `src/sim/bot/brain.ts` — `@yantra-core/sutra` intent arbitrator + `createAutoPlayBot(config)` + `stepBot(sim, bot, outActions)`.

---

## 2. Bot Brain Architecture

### 2.1 Perception Snapshot (`perception.ts`)

Each tick, `perceive(sim, state)` performs a single allocation-light read of `sim` without mutating any game state:

- **Level / Floor Identity**: Tracks `(scene, depth, level.seed, level.w, level.h)` to detect floor transitions immediately and reset visited hexes, room coverage, and stuck timers.
- **K-04 Self State**: `Position`, `Health` (`hp`, `max`, `hpRatio`), `Player` (`state`, `weaponClass`, `energy`, `energyMax`, `dodgeCooldown`, `iframes`, `combo`), `Inventory` (`stims`, `items`, `equipped`), `sim.p.stimSteps`, active `WEAPONS[weaponClass]` range & projectile flag, and `getSkillLoadout(sim)` (slot cooldowns, charges, energy costs, `SKILL_DEFS[id].range`).
- **Threats & Telegraphs**:
  - Living `Enemy` entities (`entity`, `kind`, `x`, `z`, `dist`, `hp`, `maxHp`, `elite`, `awake`, `state`, `attack`, `los` via `lineOfSight`, `isBoss: kind === 'understudy'`, `bossInvuln: isBossInvulnerable(world, e)`).
  - Active boss telegraphs via `getActiveLiveBossTelegraphs(world)` (tested against K-04's position using `isPointInBossAttack`) and `getActivePhaseShiftRings(world)` (48-tick shockwave rings).
  - Incoming hostile `Projectile` entities (`!fromPlayer`) whose velocity ray passes within `player.radius + proj.radius + 0.55 m` in the next 18 ticks.
  - Nearest melee enemy in `state === 'windup'` within `enemyRange + 0.8 m`.
- **Objectives & Progression**:
  - Active floor descent snapshot (`getSector1FloorDescent` / `getSector2FloorDescent` / `getSector3FloorDescent`): `floorStatus`, `descentGateOpen`, `extractionGateOpen`, `remainingHostiles`, `stragglerPingsActive`, `stragglerPings`.
  - Prologue state (`sim.prologue`): active onboarding step (`move`, `dash`, `combat`, `pickup_and_equip`, `enter_hub`).
  - `Run` trait: `flow`, `exitOpen`, `nearStation`, `level.exit`.
  - Ground `Drop` entities (`what === 'item'` with `item` payload, plus `stim` drops when `inv.stims < MAX_STIMS`).

---

### 2.2 Sutra High-Level Intent Arbitration (`brain.ts`)

A declarative `@yantra-core/sutra` rule tree selects the single active `BotIntent` in strict priority order each tick:

1. `DEAD` — `flow === 'dead'` → emit `{ type: 'respawn' }` (in `retry_floor1` mode) or halt & record death (in `fail_fast` test mode).
2. `PROLOGUE_SCRIPT` — `prologue && !prologue.prologueCompleted` → drive the active onboarding gate directly (move 2m, dash once, defeat corridor hostiles, pickup+equip guaranteed white drop, walk to exit).
3. `DODGE_DANGER` — K-04 is inside an active boss telegraph (`isPointInBossAttack`), inside a boss phase-shift shockwave ring, about to be hit by an enemy projectile, or adjacent to a winding-up melee/elite strike, AND `dodgeCooldown === 0 && energy >= DODGE.cost`.
4. `BOSS_FIGHT` — A living `understudy` boss exists on the floor (or `floorStatus === 'boss_telegraphing'` → reposition to open space 7m from `telegraphBeacon`).
5. `COMBAT` — Any enemy is awake within `14 m` OR any enemy is visible with LOS within `11 m`.
6. `LOOT_EQUIP` — Combat is clear (no awake enemy within `8 m`) and a ground gear drop (`what === 'item'`) within `12 m` has a higher upgrade score than K-04's currently equipped slot (or a `stim` drop exists while `inv.stims < MAX_STIMS`).
7. `DESCEND_OR_EXTRACT` — `run.exitOpen` is true (or `descentGateOpen || extractionGateOpen`) and no higher-priority combat/loot remains → path to `sim.level.exit` and press `interact` when `nearStation === 'exit'`.
8. `STRAGGLER_HUNT` — `stragglerPingsActive` (`1..5` hostiles remaining) → path directly to the nearest `stragglerPing` coordinate via hex `fillField`.
9. `EXPLORE_FRONTIER` — Unvisited reachable frontier hexes exist → path to nearest frontier cell.
10. `BACKTRACK_ROOM` — All nearby frontier cells cleared but `remainingHostiles > 0` → pick the nearest unvisited room center from `sim.level.rooms` (using `sim.level.links` BFS distance) and path there.

*(Note: Emergency stim usage `{ type: 'useStim' }` runs as a parallel reflex orthogonal to movement/combat whenever `hpRatio < 0.45 && inv.stims > 0 && sim.p.stimSteps === 0`.)*

---

### 2.3 Exploration, Backtracking & Stuck Recovery (`exploration.ts`)

To guarantee **zero soft-locks** and **zero unreachable stragglers** across procedural hex labyrinths:

1. **Hex Fog-of-War (`visited: Uint8Array`)**:
   - Sized to `level.w * level.h`, zeroed on every level/floor change.
   - Each tick, marks all walkable hex cells within vision radius `R_vis = 7.5 m` of K-04 that pass `lineOfSight` (cached per player cell change so it runs only when K-04 enters a new hex!).
   - Also tracks `visitedRooms: Set<number>` for `sim.level.rooms`.
2. **Multi-Source Frontier Flowfield**:
   - A frontier cell is any walkable cell (`nav.walk[i] === 1`) where `visited[i] === 0` that has at least one visited neighbour (or, if none remain, any unvisited walkable cell).
   - Instead of re-running pathfinding every tick, the bot caches a `goalCell` and `botField: Uint16Array` (filled via `fillField(sim.nav, goalCell, botField, NAV.maxCost * 12)`).
   - **Goal Selection**: Picks the frontier cell with lowest `nav.dist[c]` (already computed from K-04 by `updateFlow` in `step()`!). That means nearest reachable frontier selection is a single $O(W \times H)$ scan (~0.02 ms) with **zero extra Dijkstra calls** until the target cell changes or is visited!
   - Once `goalCell` is chosen, `fillField` builds the exact hex gradient to `goalCell`, and each tick `descend(sim.nav, botField, px, pz, dir)` outputs a smooth unit vector `(moveX, moveZ)`.
3. **Room-Graph Backtracking**:
   - Dead-end rooms naturally exhaust local frontier cells; when that happens, `nav.dist` immediately surfaces the nearest remaining frontier cell back down the corridor, producing clean, deterministic backtracking without oscillation.
   - When `<= 5` enemies remain, `sectorClearance.stragglerPings` overrides frontier exploration and routes K-04 straight to each remaining hostile.
4. **3-Stage Stuck Detection & Recovery**:
   - Every 15 ticks (0.25 s), compare K-04's position against the rolling anchor `(anchorX, anchorZ)`. If displacement `< 0.35 m` while intending to move (`!attacking && !dead`):
     - **Stage 1 (15–30 stuck ticks — Corner Slide):** Blend a deterministic perpendicular tangent nudge (`±60°`, alternating sign per recovery attempt) to slide off wall/pillar corners.
     - **Stage 2 (30–45 stuck ticks — Dodge Dash-Through):** Fire `actions.dodge = true` along the desired hex direction. Because `playerStep` shatters breakable props on dodge (`DODGE_SHATTER_PAD = 0.35`, excluding `barrel_red`), this cleanly smashes blocking crates/barrels and escapes tight prop clusters.
     - **Stage 3 (45+ stuck ticks — Goal Blacklist & Re-route):** Mark the current `goalCell` temporarily blacklisted (for 180 ticks) and force immediate frontier/target re-selection. Increment `telemetry.stuckRecoveries` and track `telemetry.maxStuckTicks` so Vitest flags any map-gen navigation defect.

---

### 2.4 Combat, Survival & 3-Phase Boss Policy (`combat.ts`)

1. **Target Priority Scoring**:
   - Score each awake/visible enemy:
     `priority = (isBoss ? 1000 : 0) + (elite ? 250 : 0) + (isRanged ? 80 : 0) - dist * 12 + (1 - hpRatio) * 40`
   - Aim (`aimX, aimZ`) locks onto the highest-priority target's position (with simple 1-step velocity lead for ranged weapons).
2. **Weapon-Aware Engagement & `YukaSteering` Kiting**:
   - Read `W = WEAPONS[P.weaponClass]`.
   - **Melee (`halberd` / `baton`)**: Ideal distance = `W.range[0] * 0.85` (~1.6–2.6 m). Seek via hex `descend` if no LOS or far; once in LOS, use `YukaSteering.arrive` + `separate` against nearby enemies so K-04 doesn't get body-blocked in a pack, holding `attack = true` inside `W.range[0] * 1.05`.
   - **Ranged (`shotgun` / `rifle`)**: Ideal distance = `shotgun: 4.5 m`, `rifle: 8.0 m`. If nearest melee enemy `< ideal * 0.65`, use `YukaSteering.flee` + perpendicular strafe to kite while firing; for `rifle`, stand still when safe (`dist > 5.5 m`) to build `RIFLE_STILL` damage bonus!
3. **Telegraph & Projectile Dodging**:
   - Evaluate 8 candidate escape angles (preferring perpendicular to the threat vector, filtered by `walkable(sim.nav, px + sin*3, pz + cos*3)` and outside any active boss telegraph).
   - Trigger `actions.dodge = true` in the safest direction when:
     - Inside `isPointInBossAttack(telegraph.attack, px, pz)` with `telegraph.progress >= 0.45`, OR
     - Inside `phaseShiftRing` radius during phase transition, OR
     - Incoming hostile projectile ETA `<= 12` ticks, OR
     - Adjacent melee/elite in `windup` state.
4. **Active Skills (`skill1..skill4`)**:
   - Inspect `getSkillLoadout(sim)`. Cast slot `i` (`skill1..skill4 = true`) when:
     - Slot has a `skillId`, `charges > 0`, `cooldownSteps === 0`, and `energy >= def.energyCost + DODGE.cost` (always reserves 20 energy for an emergency dodge!).
     - Primary target is within `def.range * 0.9` (and has LOS for `line`/`cone` skills).
     - Never cast offensive skills while the boss is invulnerable (`invulnTicks > 0`).
5. **3-Phase Boss Choreography Handling**:
   - When `isBossInvulnerable(sim.world, bossEntity)` is true (`48` ticks / `0.8 s` at 66% and 33% HP):
     - Stop attacking/casting skills.
     - Kite radially away from boss to `shockwaveRadiusMeters + 1.5 m` (~8.5 m) using `YukaSteering.flee`.
     - If `hpRatio < 0.65 && inv.stims > 0`, use the safe invuln window to pop a stim.
     - Resume full engagement immediately when `invulnTicks <= 4`.

---

### 2.5 Loot, Gear Scoring & Floor Progression (`loot.ts`)

1. **Deterministic Item Scorer (`scoreItem(item)`)**:
   - Pure function over `Item` (`tier`, `level`, `stats`, `affixes`, `grantedSkill`):
     - `score = item.tier * 100 + item.level * 12 + statWeightSum(item.stats) + (item.grantedSkill ? 45 : 0)`
   - Compares a ground/inventory item against `inv.equipped[item.slot]`.
2. **Auto-Pickup & Auto-Equip**:
   - When `LOOT_EQUIP` is active, navigate to the ground drop until `dist <= MANUAL_GEAR_PICKUP_RADIUS - 0.3` (`2.3 m`), then push `{ type: 'pickup_item', dropEntityId }`.
   - On the next tick, scan `inv.items` for any unequipped item whose `scoreItem(it) > scoreItem(equipped[it.slot])` (plus always equip during Prologue `pickup_and_equip`), and push `{ type: 'equip', itemId: it.id }`.
   - If the newly equipped item grants an active skill not yet on hotbar slots `0..3`, push `{ type: 'assign_skill', slot: firstEmptySlot, skillId }` so the bot immediately uses new gear skills!
3. **Floor Descent, Extraction & Sector Progression**:
   - When `run.exitOpen` (or `descent.descentGateOpen` / `descent.extractionGateOpen`), path to `sim.level.exit`.
   - When `run.nearStation === 'exit'`, pulse `actions.interact = true` (which `interactStep` → `exitTravel` routes automatically to `descendSector1/2/3Floor`, `extractSector1/2/3Zone`, or Prologue hub entry).
   - In `FULL SECTOR` mode, upon extracting back to the Hub after clearing Zone $N$, the orchestrator automatically deploys Zone $N+1$ (e.g., `corroded_noir` → `subdeck_media` → `cyanotype_vault`).

---

## 3. Live Debug Window Integration & Manual Override

### 3.1 Wiring in `src/game/game.ts`

Keep `src/sim/bot/` completely decoupled from the browser loop. In `src/game/game.ts`:
- Hold a lazy `bot: AutoPlayBot | null` instance and `autoPlayMode: 'off' | 'clear_zone' | 'full_sector'`.
- In `loop(now)`:
  1. Always sample `readInput(dt)` when `!hud.capturesInput()`.
  2. **Instant Manual Override**: If `autoPlayMode !== 'off'` and the player presses any manual control (`moveX !== 0 || moveZ !== 0 || attack || dodge || interact || skill1..4 || clickMoveTo`), immediately set `autoPlayMode = 'off'`, emit a HUD bark (`AUTO-PLAY OFF — MANUAL CONTROL`), and pass the player's own `actions` to `simStep(actions)` on the **exact same frame**.
  3. Otherwise, when `autoPlayMode !== 'off'`, call `stepBot(sim, bot, actions)` inside the fixed-step `while (accumulator >= STEP)` loop right before `simStep(actions)`.
- Copy a lightweight `autoPlay?: BotHudSnapshot | null` onto `HudState` in `src/game/hudSync.ts` (read-only view model).

### 3.2 Debug Window & Live HUD Pill

- **Debug Actions (`src/game/hud/state.ts`)**: Extend `DebugAction` with:
  - `{ type: 'set_autoplay'; mode: 'off' | 'clear_zone' | 'full_sector' }`
- **Debug Window Controls (`src/game/hud/debugAtlas.ts` + `src/game/hud/debug/autoPlayTab.ts`)**:
  - Quick toggle strip directly in `SANDBOX / SUMMON`: `AUTO-PLAY: [OFF] [CLEAR ZONE] [FULL SECTOR]`.
  - Optional dedicated `AUTO-PLAY` tab (lazy-loaded under `src/game/hud/debug/`) showing live bot telemetry: active `BotIntent`, target name/distance, visited hex % / rooms visited, enemies remaining, boss phase/invuln, stims used, gear upgrades equipped, stuck recoveries, and quick one-click zone launch buttons (`Zone 0 Prologue`, `S1-Z1 Corroded Noir`, `S1-Z2 Subdeck Media`, `S1-Z3 Cyanotype Vault`).
- **Floating Live Bot Pill (when Debug Window is closed with `Tab`)**:
  - Compact monochrome Swiss status bar at top-center while `autoPlayMode !== 'off'`:
    `[AUTO-PLAY: CLEAR ZONE]  STATE: COMBAT  |  F2/4  |  ROOMS 6/9  |  HOSTILES 7  |  STUCK 0  [STOP]`
  - Lets the owner watch K-04 fight in full-screen 3D with zero clutter and stop it with one click or any WASD press.

---

## 4. Headless Playthrough Test Suite (`tests/unit/playthrough/`)

A fast, zero-browser Vitest harness running `stepBot` + `step` at 60 Hz in Node:

### Runner API (`tests/unit/playthrough/playthroughRunner.ts`)
- `runZonePlaythrough({ zone, seed, maxTicks, deathPolicy: 'fail_fast' }): PlaythroughReport`
- Runs up to `maxTicks` (e.g., `18_000` ticks = 5 min game time for Zone 0; `54_000` ticks = 15 min game time for a 5-floor zone). At ~0.12 ms/tick in Node, a full 3-floor zone completes in **~1.5–3 seconds**.
- Stops immediately on:
  - `zone_cleared` + extraction complete (PASS),
  - `flow === 'dead'` in `fail_fast` mode (FAIL with cause),
  - `maxStuckTicks > 180` (3 s unrecoverable stall → FAIL `soft_lock_stuck`),
  - `tick >= maxTicks` (FAIL `timeout_soft_lock`).

### Structured `PlaythroughReport` Telemetry
```ts
export interface PlaythroughReport {
  readonly zone: string;
  readonly seed: number;
  readonly passed: boolean;
  readonly failureReason: string | null;
  readonly totalTicks: number;
  readonly clearTimeSeconds: number;
  readonly floorsCleared: number;
  readonly totalFloors: number;
  readonly roomsVisited: number;
  readonly totalRooms: number;
  readonly enemiesKilled: number;
  readonly remainingHostiles: number;
  readonly bossDefeated: boolean;
  readonly bossPhasesSeen: number[];
  readonly damageTaken: number;
  readonly deaths: number;
  readonly stimsUsed: number;
  readonly itemsPickedUp: number;
  readonly itemsEquipped: number;
  readonly skillsCast: number;
  readonly dodgesTriggered: number;
  readonly maxStuckTicks: number;
  readonly stuckRecoveries: number;
  readonly determinismHash: string; // FNV-1a over final summary + telemetry
}
```

### Initial Test Matrix
1. `tests/unit/playthrough/zone0.playthrough.test.ts` — Full Prologue Zone 0 (`move` → `dash` → `combat` → `pickup_and_equip` → `enter_hub`) across 3 seeds + bit-exact determinism assertion.
2. `tests/unit/playthrough/sector1.playthrough.test.ts` — Full multi-floor clear + boss kill + extraction for:
   - `corroded_noir` (3 floors + Rorschach Auditor) across 2 seeds
   - `subdeck_media` (4 floors + Deck-05 Sovereign) across 2 seeds
   - `cyanotype_vault` (5 floors + Prussian Architect) across 2 seeds
   - Verifies zero soft-locks, zero unreachable stragglers, `maxStuckTicks < 180`, and identical `determinismHash` on replay.

---

## 5. Beads Decomposition (5 Disjoint Implementation Tasks)

| # | Bead Title | Owned Files | Acceptance Criteria |
|---|---|---|---|
| **1** | **Bot Core Types, Perception & Exploration/Stuck Nav** | `src/sim/bot/types.ts`, `src/sim/bot/perception.ts`, `src/sim/bot/exploration.ts`, `tests/unit/bot/exploration.test.ts` | Pure `perceive(sim)` + hex fog-of-war frontier explorer + room backtracking + 3-stage stuck recovery (corner slide, dodge-shatter, blacklist). 100% deterministic, `depcruise` 0 errors. |
| **2** | **Bot Combat, Telegraph Dodge, Skills, Boss & Loot Brain** | `src/sim/bot/combat.ts`, `src/sim/bot/loot.ts`, `src/sim/bot/brain.ts`, `src/sim/bot/index.ts`, `tests/unit/bot/combat.test.ts` | `@yantra-core/sutra` intent arbitrator + `YukaSteering` kiting + boss telegraph/phase-shift dodging + skill/stim usage + `scoreItem` pickup/equip. Unit tests for boss invuln kiting, telegraph dodge, and gear upgrade equip. |
| **3** | **Headless Playthrough Test Runner (Zone 0 & Sector 1)** | `tests/unit/playthrough/playthroughRunner.ts`, `tests/unit/playthrough/zone0.playthrough.test.ts`, `tests/unit/playthrough/sector1.playthrough.test.ts` | Full automated playthroughs clearing Zone 0 and Sector 1 Zones 1–3 across multiple seeds, emitting `PlaythroughReport`, asserting zero soft-locks, boss defeat, and bit-exact determinism. |
| **4** | **Live Game Loop Auto-Play Hook & Instant Manual Override** | `src/game/game.ts`, `src/game/hudSync.ts`, `src/game/hud/state.ts` | Wires `stepBot` into `game.ts` fixed-step loop when `autoPlayMode !== 'off'`, adds `set_autoplay` `DebugAction`, syncs `BotHudSnapshot` to `HudState`, and yields immediately to player WASD/click/key input on the same frame. |
| **5** | **Debug Window Auto-Play Controls & Floating Live HUD Pill** | `src/game/hud/debugAtlas.ts`, `src/game/hud/debug/autoPlayTab.ts`, `src/game/hud/autoPlayPill.ts`, `src/game/hud/index.ts`, `tests/e2e/autoplay.spec.ts` | Adds `OFF / CLEAR ZONE / FULL SECTOR` toggle in Debug Window + live telemetry tab + minimal floating 3D status pill with `[STOP]` button. E2E smoke test verifies toggling Auto-Play moves K-04 and manual key press disables it. |
