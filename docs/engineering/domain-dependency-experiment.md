# Domain Dependency Experiment: `RATING.stillSteps` & Entropy (`friction`)

- **Status:** Baseline Experiment (Zero Gameplay Changes)
- **Related Specs & Docs:** [`INTENTION.md`](../../INTENTION.md), [`ARCHITECTURE.md`](../../ARCHITECTURE.md), [`openspec/changes/dependency-aware-engineering/proposal.md`](../../openspec/changes/archive/2026-12-21-dependency-aware-engineering/proposal.md), [`openspec/changes/dependency-aware-engineering/design.md`](../../openspec/changes/archive/2026-12-21-dependency-aware-engineering/design.md)
- **Reference Constant:** `RATING.stillSteps` (`480` steps = 8 seconds at 60 Hz) in [`src/sim/tuning/index.ts`](../../src/sim/tuning/index.ts#L434)

## 1. Purpose & Motivation

[`INTENTION.md`](../../INTENTION.md) frames the core architectural question behind Collex's engineering toolchain:

> *Suppose K-04 can stand still twice as long near alert enemies before Entropy rises. How would that affect the loot a player finds?*

A naive reading of `RATING.stillSteps = 480` sees a single number in a tuning file. In reality, changing `RATING.stillSteps` alters how quickly **Entropy** (`Run.friction` in the simulation) accumulates, which silently shifts enemy elite promotion, Tier 6 (`Artifact`) drop weights, `redaction` currency drops, HUD meters and floating labels, reactive audio beds, post-processing decay/shift, save validation, deterministic test snapshots, and Ink story branching across Sectors I–IV.

This document records a **non-invasive baseline trace** (no gameplay code modified) using `RATING.stillSteps` as the reference change to evaluate five dependency-analysis mechanisms side by side:

1. **Static import analysis** (`dependency-cruiser`)
2. **Logical project & task affected analysis** (Nx)
3. **Runtime test-module dependency recording** (Vitest `experimental.recordDependencies`)
4. **OpenSpec scenario-to-test traceability** (`openspec` + `scripts/spec-trace-check.ts`)
5. **Agent-assisted domain reasoning** (ECS trait, event union, and cross-layer semantic tracing)

---

## 2. Confirmed Code Chain (`RATING.stillSteps` -> Gameplay, Loot, Presentation, Persistence, Story)

Every link below is directly verified in the repository source files.

```mermaid
flowchart TD
  T["src/sim/tuning/index.ts:434<br/>RATING.stillSteps = 480<br/>stillRange = 12, stillFriction = 6"] -->|"static import"| P["src/sim/systems/player.ts:483-489<br/>playerStep(): awakeNear(12m) && stillSteps > 0"]
  P -->|"calls addFriction"| R["src/sim/systems/rating.ts:56-62<br/>Run.friction (0..100) + SimEvent 'friction'"]

  R -.->|"ECS trait read: Run.friction<br/>(no static import of rating.ts)"| C["src/sim/systems/combat.ts:31,99,113<br/>wakePack() -> elitePromotionChance(friction)"]
  C -->|"promotes waking enemy to elite"| K["src/sim/systems/combat.ts:314-323<br/>killEnemy() passes friction & elite"]
  R -.->|"ECS trait read: Run.friction"| K
  K -->|"passes ctx.friction & ctx.elite"| D["src/sim/items/drops.ts:44-89<br/>rollDrops(): redactions + item roll"]
  D -->|"calls rollTier"| TI["src/sim/items/tier.ts:23-42<br/>tierWeights(): Tier 6 weight = 0.015 * friction"]
  D -->|"calls generateItem"| GE["src/sim/items/generate.ts:39,231<br/>Tier 6 Artifact generation"]
  R -.->|"step.ts:71 passes r.friction"| EC["src/sim/economy/index.ts:267-285<br/>gamble() -> tierWeights()"]

  R -.->|"SimEvent 'friction' + Run.friction"| HS["src/game/hudSync.ts:267-273,524<br/>ENTROPY meter + floatOut"]
  R -.->|"SimEvent 'friction'"| LB["src/game/view/actors/labels.ts:72-75<br/>world-space '+N friction' label"]
  R -.->|"Run.friction / 100 + SimEvent 'friction'"| GM["src/game/game.ts:527,555-563<br/>AudioMix, decay, pipeline.controls.shift"]
  GM --> AU["src/engine/audio/layers.ts:967-1001,1092<br/>sounds.ts:1220-1221 ('tape_hiss', 'wrongness')"]

  R -.->|"ECS trait read: Run.friction"| SV["src/sim/save.ts:105,131<br/>SaveSchema & toSave()"]
  R -.->|"ECS trait read: Run.friction"| SM["src/sim/summary.ts:64<br/>SimSummary -> window.__game.snapshot()"]

  R -.->|"narrator.ts:134 -> story/index.ts:175"| ST["story/globals.ink:26,102-107,250,268-269<br/>passive() -> know(), ch07, refusal_open()"]
  ST --> ST2["story/act4.ink:206 & story/vendors.ink:307-339<br/>Ending branch & Supervisor lines"]
```

### Step-by-Step Verified Trace

1. **Timer & Trigger Thresholds ([`src/sim/tuning/index.ts`](../../src/sim/tuning/index.ts#L428-L443)):**
   - `RATING.stillSteps = 480` (steps of uninterrupted stillness required before each Entropy pulse).
   - `RATING.stillRange = 12` (metres within which an awake enemy must be present).
   - `RATING.stillFriction = 6` (Entropy added per 480-step stillness window).
   - `RATING.eliteDiv = 400` (divisor for waking elite promotion probability).
   - *Sibling constants (distinct from stillness, same downstream `Run.friction` sink):* `PROPS.cameraFriction = 8` ([`src/sim/systems/props.ts`](../../src/sim/systems/props.ts#L57)) and `RATING.emptySectorFriction = 15` ([`src/sim/systems/flow.ts`](../../src/sim/systems/flow.ts#L215)).
   - *Naming disambiguation:* `Player.stillSteps` ([`src/sim/world/traits.ts`](../../src/sim/world/traits.ts#L107)) tracks raw stationary steps for `RIFLE_STILL` damage/crit scaling ([`src/sim/systems/player.ts`](../../src/sim/systems/player.ts#L138), [`src/sim/systems/combat.ts`](../../src/sim/systems/combat.ts#L186)) and conditional affixes ([`src/sim/items/stats.ts`](../../src/sim/items/stats.ts#L44)), whereas `sim.p.stillFriction` ([`src/sim/systems/internal.ts`](../../src/sim/systems/internal.ts#L31)) counts steps toward `RATING.stillSteps`. Meanwhile, `BARK_TUNING.stillSteps = 600` in [`src/game/story/table.ts`](../../src/game/story/table.ts#L97) governs idle narrative barks (`bark_still`) in [`src/game/story/index.ts`](../../src/game/story/index.ts#L334) independently of `RATING.stillSteps`.

2. **Stillness Accumulation ([`src/sim/systems/player.ts`](../../src/sim/systems/player.ts#L440-L505)):**
   - `playerStep()` increments `P.stillSteps` whenever `moved < 1e-4` (lines 440–441).
   - At lines 483–489, if `P.stillSteps > 0 && awakeNear(sim, pos.x, pos.z, RATING.stillRange)`, `sim.p.stillFriction` increments; upon reaching `RATING.stillSteps`, it resets to `0` and calls `addFriction(sim, RATING.stillFriction, 'stillness')`. Moving or having no awake enemy within `12 m` resets `sim.p.stillFriction` to `0`.

3. **Entropy Trait Mutation & Event Emission ([`src/sim/systems/rating.ts`](../../src/sim/systems/rating.ts#L56-L62)):**
   - `addFriction(sim, delta, reason)` clamps `Run.friction` to `[0, 100]` in the Koota ECS `Run` world trait ([`src/sim/world/traits.ts`](../../src/sim/world/traits.ts#L26)).
   - When `r.friction !== before`, it emits `{ type: 'friction', delta: r.friction - before, reason }` ([`src/sim/world/events.ts`](../../src/sim/world/events.ts#L92)).

4. **Elite Promotion on Pack Wake ([`src/sim/systems/combat.ts`](../../src/sim/systems/combat.ts#L31-L120)):**
   - `elitePromotionChance(friction)` computes `linear(0, 1 / RATING.eliteDiv, friction)` (`friction / 400`, i.e. `0%` at friction 0 up to `25%` at friction 100).
   - `wakePack(sim, pack)` reads `run(sim.world).friction` (line 99) and, for each non-elite sleeping member when `friction > 0`, rolls `sim.rng.spawn.chance(elitePromotionChance(friction))` (line 113), promoting it to `elite: true` with `ENEMY.eliteHp` (`2.6x`), `ENEMY.eliteDamage` (`1.4x`), and `ENEMY.eliteRadius` (`1.2x`).
   - *Key structural boundary:* `combat.ts` does **not** import `player.ts` or call `addFriction`; it reads `Run.friction` through the ECS world trait.

5. **Tier 6 (`Artifact`) Loot & Redaction Drops ([`src/sim/items/tier.ts`](../../src/sim/items/tier.ts#L23-L42), [`src/sim/items/drops.ts`](../../src/sim/items/drops.ts#L44-L89), [`src/sim/economy/index.ts`](../../src/sim/economy/index.ts#L267-L285)):**
   - On enemy death, `killEnemy()` ([`src/sim/systems/combat.ts`](../../src/sim/systems/combat.ts#L314-L323)) passes `friction: r.friction` and `elite: E.elite` to `rollDrops()`.
   - `rollDrops()` invokes `rollTier()` -> `tierWeights()` ([`src/sim/items/tier.ts`](../../src/sim/items/tier.ts#L30)), where Tier 6 (`Artifact`) weight is `linear(0, TIER6_PER_FRICTION, friction)` (`0.015 * friction`; `0` at zero friction) and multiplied by `TIER_ELITE_MULT[6] = 2` ([`src/sim/items/tuning.ts`](../../src/sim/items/tuning.ts#L102-L107)). Because elites also guarantee an item drop (`if (ctx.elite || rng.chance(itemChance))`, `drops.ts:56`) and double Tier 6 weight, higher `Run.friction` compounds Tier 6 odds both directly and via elite promotion.
   - `rollDrops()` also rolls `redaction` currency drops whenever `friction > 0` (`drops.ts:77-86`): probability `(friction / 100) * REDACTION_CHANCE * (ctx.elite ? REDACTION_ELITE_MULT : 1)` (`0.25` base, `3x` for elites) and stack amount `stepped(1, REDACTION_PER_STEP, friction, REDACTION_FRICTION_STEP)` (`1 + floor(friction / 40)`).
   - At the hub vending machine, `step.ts:71` forwards `r.friction` into `applyEconomyCommand()`, where `gamble()` (`economy/index.ts:276-280`) calls `tierWeights()` so Tier 6 vending odds scale identically with `Run.friction`.

6. **HUD, 3D Labels, Audio, and Post-Processing ([`src/game/hudSync.ts`](../../src/game/hudSync.ts#L267-L273), [`src/game/view/actors/labels.ts`](../../src/game/view/actors/labels.ts#L72-L75), [`src/game/game.ts`](../../src/game/game.ts#L527-L563)):**
   - `hudSync.ts` turns `'friction'` events (`|delta| >= 1`) into floating HUD text (`floatOut`) and copies `run.friction` into `HudState.friction` (`hudSync.ts:524`), rendered as the `ENTROPY` meter by [`src/game/hud/dockMeters.ts`](../../src/game/hud/dockMeters.ts) and [`src/game/hud/strings.ts`](../../src/game/hud/strings.ts#L31).
   - `labels.ts:72-75` projects `'friction'` events via `floatText.friction(e.delta)` ([`src/game/view/actors/strings.ts`](../../src/game/view/actors/strings.ts#L24)).
   - `game.ts:527` populates `mixResult.friction = (r?.friction ?? 0) / 100`, driving reactive audio beds `tape_hiss` and `wrongness` in [`src/engine/audio/layers.ts`](../../src/engine/audio/layers.ts#L967-L1001) (`reactsTo: 'friction'`), while [`src/engine/audio/sounds.ts`](../../src/engine/audio/sounds.ts#L1220-L1221) triggers `'friction'` SFX when `e.delta > 0`.
   - `game.ts:555-563` computes `decay = Math.min(1, friction * GAME.frictionDecay + (modules.narrator?.decay() ?? 0))` (`GAME.frictionDecay = 0.6` at `game.ts:52`) and sets `pipeline.controls.shift = Math.min(1, pulse + friction * 0.25)`.

7. **Save Schema & Deterministic Snapshot ([`src/sim/save.ts`](../../src/sim/save.ts#L105-L131), [`src/sim/summary.ts`](../../src/sim/summary.ts#L64)):**
   - `SaveSchema` enforces `friction: Rating` (`0..100` finite number), and `toSave()` persists `run.friction`.
   - `summarize()` exposes `friction: r4(run?.friction ?? 0)` on `SimSummary`, which feeds `window.__game.snapshot()` ([`src/game/hooks.ts`](../../src/game/hooks.ts#L4)). Any deterministic replay whose inputs trigger a `480`-step stillness boundary will diverge in `snapshot().friction` if `RATING.stillSteps` changes.

8. **Narrative & Ending Hooks ([`src/game/story/narrator.ts`](../../src/game/story/narrator.ts#L134), [`src/game/story/index.ts`](../../src/game/story/index.ts#L175), [`story/globals.ink`](../../story/globals.ink#L26-L269)):**
   - `createNarrator` copies `run.friction` into `StoryContext`, and `sync()` mirrors it to the Ink global `VAR friction = 0`.
   - `passive()` ([`story/globals.ink`](../../story/globals.ink#L102-L106)) computes `MIN(25, deaths * 2 + friction / 4 + best_depth)` into `know()`.
   - `chapter_ready(7)` (`globals.ink:250`) unlocks at `at("gaffer") && (deaths >= 2 || friction >= 20)`.
   - `refusal_open()` (`globals.ink:268-269`) requires `friction >= 15` to offer Chapter 16's refusal endings (`story/act4.ink:206`) instead of forcing `renewal`.
   - Supervisor station greetings ([`story/vendors.ink`](../../story/vendors.ink#L307-L339)) branch to `supervisor_friction` when `friction >= 50 && pick < 40`.

---

## 3. Explicit Separation: Confirmed Dependencies vs. Hypotheses

To keep architectural claims falsifiable, this experiment strictly separates **confirmed code/spec dependencies** from **unverified hypotheses** requiring deterministic replay or human playtesting.

### Confirmed Dependencies (Observed in Code & Existing Tests)

- **Static & Direct Calls:** `src/sim/tuning/index.ts` (`RATING`) -> `src/sim/systems/player.ts` -> `src/sim/systems/rating.ts` (`addFriction`).
- **ECS World-Trait Coupling (`Run.friction`):** `rating.ts` writes `Run.friction`, which is independently read by `combat.ts` (`wakePack`, `killEnemy`), `step.ts` -> `economy/index.ts` (`gamble`), `save.ts`, `summary.ts`, `hudSync.ts`, `game.ts`, and `narrator.ts`.
- **Parameter & Value Propagation:** `killEnemy()` and `gamble()` pass `Run.friction` into `rollDrops()`, `rollTier()`, `tierWeights()`, and `generateItem()`.
- **Event Union Coupling (`SimEvent` `'friction'`):** `rating.ts` emits `{ type: 'friction', delta, reason }`, consumed by `hudSync.ts`, `labels.ts`, and `engine/audio/sounds.ts`.
- **Existing Test Coverage Confirmed in Repo:**
  - `tests/unit/sim/rating.test.ts` and `tests/unit/rulebook/rating.test.ts` directly assert `RATING.stillSteps === 480`, `RATING.stillFriction === 6`, stillness accumulation within `12 m`, and reset on movement.
  - `tests/unit/sim/rulebook-combat-enemies.test.ts` and `tests/unit/sim/curves.test.ts` assert `elitePromotionChance(friction)` and `tierWeights({ friction })` / `redaction` scaling.
  - `tests/unit/sim/rulebook-economy-progression.test.ts` asserts stillness friction, vending gamble Tier 6 weights with friction, and `parseSave()` bounds on `run.friction`.

### Hypotheses (Not Yet Proven Without Running Targeted Experiments / Playtests)

- **H1 (Loot & Elite Rate Sensitivity Under Doubling `RATING.stillSteps`):** Raising `RATING.stillSteps` from `480` to `960` (halving stillness Entropy gain rate per minute of idle exposure) is hypothesized to reduce average `Run.friction` during cautious ranged (`rifle`) play, lowering both waking elite promotions and Tier 6 / redaction drop yields unless compensated by `PROPS.cameraFriction` or `RATING.emptySectorFriction`. *Verification method:* deterministic multi-seed simulation replay comparing `Tier 6` count, `redaction` count, and `elite` promotion count at `stillSteps = 480` vs. `960` under identical `Actions` traces.
- **H2 (PRNG Stream Alignment Side-Effect):** Even when `rollTier()` does not select Tier 6, changing whether an enemy is promoted to elite in `wakePack()` (`sim.rng.spawn`) or whether a `redaction` drop rolls (`sim.rng.loot`) can consume or shift PRNG state, hypothetically altering subsequent spawn/drop rolls in deterministic runs. *Verification method:* seed-locked diff of `SimSummary` and `InventoryState` across fixed step scripts.
- **H3 (Narrative Gate Timing):** In low-death runs where players avoid breaking cameras, slower stillness Entropy may delay reaching `friction >= 15` (`refusal_open()`) or `friction >= 20` (Chapter 7 at Gaffer) until later depths. *Verification method:* Ink director simulation test across recorded sector runs.
- **H4 (Player Feel & Exploit Tradeoff — Requires Owner Judgment):** Whether `stillSteps = 480` makes standing still near enemies feel like tense defiance or an optimal Tier 6 farming tactic cannot be decided by static analysis, tests, or OPA policies; per [`INTENTION.md`](../../INTENTION.md) and [`AGENTS.md`](../../AGENTS.md) Rule 13, feel and balance decisions require owner playtesting.

---

## 4. Five-Mechanism Comparative Evaluation

The table below evaluates how each of the five mechanisms behaves when asked: *"What is impacted if `RATING.stillSteps` in `src/sim/tuning/index.ts` changes?"*

> **Workspace note:** At the time of this baseline experiment, `dependency-cruiser` (`18.9.1`), `vitest` (`5.1.2`), `@fission-ai/openspec` (`2.4.1`), and `.tools/bin/opa` (`v1.23.3`) are present in the workspace alongside `nx.json` and logical `project.json` files, while `nx@24.1.1` installation, `vitest.config.ts` `recordDependencies`, and `scripts/impact-plan.ts` are defined in [`openspec/changes/dependency-aware-engineering/`](../../openspec/changes/archive/2026-12-21-dependency-aware-engineering/proposal.md) and pending final implementation. Assessments of Nx and Vitest recorded dependencies therefore reflect their exact configured boundaries and observed `vitest@5.1.2` implementation in `node_modules/`.

| Mechanism | Where It Succeeds | Where It Overestimates | Where It Underestimates | Where It Lacks Information |
|---|---|---|---|---|
| **1. Static Import Analysis (`dependency-cruiser`)** | Precisely resolves `src/sim/tuning/index.ts` -> `player.ts` -> `rating.ts` and `combat.ts`; enforces layer invariants (`sim-no-three`, `sim-no-engine-or-game`, `engine-no-game`). | **Barrel amplification:** `src/sim/tuning/index.ts` exports `PLAYER`, `WEAPONS`, `ENEMY`, `CROWD`, `XP`, `BARKS`, and `RATING` together. Any file importing `ENEMY` or `WEAPONS` (e.g., `src/game/view/actors/animate.ts`, `drones.ts`, `src/game/view/fx/projectiles.ts`) appears statically dependent on `tuning.ts` even though it never reads `RATING`. | **ECS & Event Indirection:** Sees **zero** causal edge from `player.ts` / `rating.ts` (`Run.friction` writer) to `tier.ts`, `drops.ts`, `economy/index.ts`, `hudSync.ts`, `labels.ts`, `game.ts`, `audio/layers.ts`, `save.ts`, or `story/narrator.ts` because those modules communicate via ECS traits (`Run`) and `SimEvent` strings rather than direct function imports. | Has no concept of symbol-level property usage (`RATING.stillSteps` vs. `ENEMY`), runtime probability curves, Ink scripts (`story/*.ink`), or browser/shader behavior. |
| **2. Nx Affected Analysis (`nx.json` + `project.json`)** | Cleanly maps file edits in `src/sim/**` to downstream logical projects (`sim` -> `engine`, `game`, `hud`, `tests-unit`) via `implicitDependencies` and `namedInputs`, enabling fast local caching and proportional coarse project selection. | **Project-level coarseness:** Editing `RATING.stillSteps` marks the entire `sim` project and every downstream project (`engine`, `game`, `hud`, `tests-unit`) as affected, even for unrelated submodules like `src/sim/level/` or `src/engine/physics/`. | **Non-code / cross-boundary omissions:** Does not automatically infer that `tests-browser` or `tests-e2e` must re-verify `ENTROPY` HUD visuals or `story/` thresholds unless `sim` is explicitly wired into their `implicitDependencies` (currently `tests-browser` lists `["engine", "game", "hud", "assets"]` and `tests-e2e` lists `["game", "hud", "story", "assets"]`, relying on `game` -> `sim` transitively). | Treats each logical project as an opaque box; cannot distinguish which specific rule, drop table, or narrative chapter inside `sim` or `story` is sensitive to `stillSteps`. |
| **3. Vitest Runtime Dependency Recording (`experimental.recordDependencies`)** | Records exact modules actually loaded during each unit test execution into `<cacheDir>/dependencies.json` (`RecordedModulesResolver` in `vitest@5.1.2`), directly linking `src/sim/tuning/index.ts` to executed tests (`tests/unit/sim/rating.test.ts`, `tests/unit/rulebook/rating.test.ts`, etc.) and bypassing static-only type imports. | **Shared-fixture breadth:** Tests that boot `createSim()` (`src/sim/create.ts`) or `step()` (`src/sim/step.ts`) load nearly the entire `src/sim/` graph at runtime, flagging unrelated tests (e.g., level generation or projectile tests) as related to `tuning.ts`. | **Cold-cache, pool, and coverage blind spots:** Produces no mapping when cache is cold or disabled; only sees Node unit tests (`vitest.config.ts`), missing Playwright E2E (`tests/e2e/`), browser Chromium pools, unexecuted dynamic `import()` branches, and Ink runtime logic not exercised by unit tests. | Records *module load*, not *data dependency*: it knows `rating.test.ts` loaded `tuning.ts`, not that `drops.test.ts` depends on `Run.friction` produced after 480 steps of stillness. |
| **4. OpenSpec Scenario Traceability (`openspec` + `spec-trace-check.ts`)** | Directly captures behavioral intent and cross-layer requirements: [`compliance-friction/spec.md`](../../openspec/changes/archive/2026-12-23-first-playable-alpha/specs/compliance-friction/spec.md) explicitly links `480` stillness steps -> `Friction` rise -> `tier 6` drops -> `elite` spawns -> `interface decay`; [`story/spec.md`](../../openspec/changes/archive/2026-12-19-story-four-acts/specs/story/spec.md) links `friction` -> `know()`, `supervisor`, and `chapter 16` finale branches. | **Change-level aggregation:** If scenarios are only traced at whole-file or change level in `verification.md`, unrelated scenarios in the same spec file can be pulled into a verification list. | **Unarchived / unlinked deltas:** Traceability checks only inspect changes that maintain a `verification.md` table and pass `spec-trace-check.ts`; behaviors without updated specs or with coarse scenario titles (`all 13 scenarios`) remain invisible to automated tracing. | Does not execute static import graphs or detect new code consumers (e.g., a new audio layer or HUD widget reading `Run.friction`) unless a human or agent updates the spec. |
| **5. Agent-Assisted Domain Reasoning** | **Only mechanism that discovers the full causal chain upfront:** connects `RATING.stillSteps` -> `sim.p.stillFriction` -> `Run.friction` -> `elitePromotionChance` -> `rollDrops` (`tierWeights` Tier 6 + `redaction` drops) -> `economy.gamble` -> `hudSync` / `labels` / `audio` / `decay` -> `save` / `snapshot` -> `story/globals.ink`, and distinguishes `Player.stillSteps` and `BARK_TUNING.stillSteps` from `RATING.stillSteps`. | Can hypothesize plausible downstream effects (e.g., PRNG stream drift in H2 or narrative pacing shifts in H3) that turn out to be negligible in practice until tested. | Vulnerable to context truncation or missed files if an agent skips systematic `grep`/source checks or relies on memory instead of reading `src/` and `story/`. | Cannot self-verify runtime probabilities, frame timings, or whether a gameplay change *feels* good; must hand off predictions to deterministic Vitest/Playwright checks and owner playtesting. |

### Synthesis: Why Collex Needs All Five Lenses Together

```mermaid
flowchart LR
  S["Static Graph<br/>(dependency-cruiser)"] -->|"Catches illegal imports &<br/>direct callers"| P["Deterministic Plan<br/>(OPA + impact-plan.ts)"]
  N["Project Graph<br/>(Nx affected)"] -->|"Selects affected layers &<br/>cached targets"| P
  V["Runtime Test Map<br/>(Vitest recordDependencies)"] -->|"Narrows executed unit tests<br/>on warm cache"| P
  O["Spec Traceability<br/>(OpenSpec verification.md)"] -->|"Links behavioral invariants<br/>(Tier 6, elites, story)"| P
  A["Agent Domain Reasoning<br/>(ECS + Event + Ink trace)"] -->|"Uncovers implicit Run.friction<br/>data flows & hypotheses"| P
```

1. **Static imports** tell us *who is allowed to talk to whom* and catch barrel over-approximation (`tuning.ts`).
2. **Nx** tells us *which logical subsystems and cached build/lint/test targets are touched* without restructuring `src/`.
3. **Vitest `recordDependencies`** tells us *which Node unit tests actually executed the changed modules*.
4. **OpenSpec traceability** tells us *which behavioral guarantees (`480` steps, Tier 6, elites, finale branching) would be broken* even when static imports cross ECS/Ink boundaries.
5. **Agent domain reasoning** bridges the gap between ECS writers (`player.ts` / `rating.ts`) and readers (`combat.ts` / `drops.ts` / `hudSync.ts` / `story/`), turning hidden state coupling into explicit test hypotheses and deterministic replay checks.
