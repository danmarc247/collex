# ARCHITECTURE

How Collex is put together: layers, modules, how they talk, where data lives, how the game is
built, tested and (in future) delivered, and the rules that keep it modular. Every statement about
the code names a file. The numbers describe commit `404506f` (19 Dec 2026), not the uncommitted
work of other agents in the working tree.

## 1. Purpose and how to read this file

Read it after `AGENTS.md` and before changing how modules connect. Sections 2 to 8 describe what
is built and how it is verified; section 9 lists the rules a new module must follow; section 10
lists where the code breaks those rules today, which is the plan for making the game more modular;
section 11 says how to keep this file true; section 12 lists where `AGENTS.md` or a skill
disagrees with the code.

| Document | Holds | Wins when it disagrees with this file? |
|---|---|---|
| `AGENTS.md` | binding rules for every agent | yes |
| `openspec/` | what the game should do (behaviour) | yes, for behaviour |
| Beads (`npx bd`) | open work and project memory | yes, for work |
| `AGENT_HANDOFF.md` | state of the checkout, in-flight work, decisions | yes, for current state |
| `ARCHITECTURE.md` (this file) | structure, dependencies, data flow, pipeline | for structure |
| `.agents/skills/*` | recipes and exact APIs | the code wins; fix the skill |

Diagrams are Mermaid, which GitHub renders. Section 4 and the gap counts in section 10 come from
`npm run arch:report` (section 11).

## 2. System context

```mermaid
flowchart LR
  player(["Player"]) -->|"keyboard, mouse, gamepad"| browser["Browser tab: Collex"]
  browser -->|"static files"| host["Static host (GitHub Pages, planned)"]
  browser -->|"saves, settings, story state"| idb[("IndexedDB")]
  owner(["Owner"]) -->|"GAME.md, sign-off, merges"| repo["Git repository on GitHub"]
  agents(["Coding agents: Claude Code, Codex, Antigravity"]) -->|"commits on main"| repo
  agents --> tools["npm scripts, Vitest, Playwright, OpenSpec, Beads"]
  tools --> repo
  repo -.->|"no pipeline yet (section 8)"| host
```

The game is a static web app: no server, no accounts (`GAME.md`). Everything it needs at run time
comes from its own origin (`public/`, the Vite bundle) and the browser's IndexedDB
(`src/game/storage.ts`).

## 3. Layers and the dependency rule

```mermaid
flowchart TD
  game["src/game: boot, loop, scenes, views, HUD, story player, test hooks"]
  engine["src/engine: renderer, post, input, audio, loaders, physics, motion adapters"]
  sim["src/sim: pure deterministic simulation, generators, schemas"]
  types["src/types: .d.ts for untyped packages"]
  story["story/*.ink"] -->|"npm run story:build"| pub["public/story/collex.json"]
  game --> engine
  game --> sim
  engine --> sim
  game -->|"fetch at boot"| pub
  scripts["scripts/*.mjs: assets, story, screenshots, arch report"] -.->|"writes"| pub
  tests["tests/: unit, browser, e2e, bench"] -.->|"imports"| sim
  tests -.-> engine
  tests -.-> game
```

Arrows point from importer to imported. No arrow may point upward: `src/sim` imports neither
`src/engine` nor `src/game`, and `src/engine` does not import `src/game`. The import graph of
commit `404506f` has no violation of this rule; `tests/unit/architecture/boundaries.test.ts`
keeps it so.

| Module | Responsibility | May import | Must not import | Entry file | Size (files / lines) |
|---|---|---|---|---|---|
| `src/sim` | game state in the koota ECS world, fixed 1/60 s step, level generation, items, economy, AI, save schema | koota, zod, pure-rand, simplex-noise, sutra, yuka, kompute, labyrinthos (each via its adapter) | `three`, DOM, browser-only packages, `src/engine`, `src/game`, `Math.random`, `Date.now`, `performance.now` | `src/sim/step.ts` (`step`), `src/sim/create.ts` (`createSim`) | 58 / 10,932 |
| `src/engine` | WebGPU renderer and post pipeline, quality tiers, input devices, audio, asset loader, TSL helpers, physics and navigation adapters, UI motion adapters, event bus | `src/sim` (types and pure helpers), `three/webgpu`, `three/tsl`, `three/addons`, its adapters' libraries | `src/game` | `src/engine/renderer.ts`, `src/engine/look.ts`, `src/engine/audio/index.ts` | 37 / 6,422 |
| `src/game` | boot, frame loop, app flow, camera, view modules (level, actors, fx), HTML HUD, story player, storage, test hooks | `src/sim`, `src/engine`, `three/*` | nothing above it; views and HUD must not write game state | `src/game/boot.ts` (from `index.html`) | 140 / 21,254 |
| `src/types` | type declarations for untyped packages | none | runtime code | - | 6 / 169 |
| `story/` | ink sources of the four acts | ink `INCLUDE` | - | `story/collex.ink` | 9 / 3,029 |
| `scripts/` | Node tools: asset fetch and build, asset lint, story build, screenshots, playtest, stable build, arch report | Node, dev dependencies | `src/` at run time (they read files, they do not import game code) | one file per tool | 18 files |
| `tests/` | unit and Node integration, browser integration, e2e, benchmarks, goldens | everything | - | `vitest.config.ts`, `vitest.browser.config.ts`, `playwright.config.ts` | 49 `.ts` files |

## 4. Module catalogue (as built)

Every folder two levels deep under `src/`. "Entry" is the folder's `index.ts`; a dash means the
folder has none and callers import its files directly (gap 5).

| Folder | Files | Lines | Responsibility | Public entry |
|---|---:|---:|---|---|
| `src/sim` (root files) | 14 | 1,932 | step order, sim creation, traits, events, actions, save schema, RNG, hex maths, flow-field nav, tuning, curves | - (`step.ts`, `create.ts`, `traits.ts`, `events.ts`, `save.ts`) |
| `src/sim/ai` | 3 | 400 | enemy intent rules (Sutra), steering (Yuka, Kompute) | - |
| `src/sim/economy` | 2 | 364 | vendor commands: buy, sell, gamble, scrap, calibrate, reroll, socket | `index.ts` |
| `src/sim/enemies` | 2 | 351 | species ecology and roster per tileset | - |
| `src/sim/items` | 12 | 1,682 | item types, generation, affixes, tiers, drops, stats | `index.ts` |
| `src/sim/level` | 13 | 3,346 | hex sector generator, labyrinth interiors, placement, schema, validation | `index.ts` |
| `src/sim/systems` | 12 | 2,857 | per-step systems: player, enemies, tactics, combat, projectiles, props, loot, rating, flow (level load, interact) | - |
| `src/engine` (root files) | 12 | 1,445 | renderer, look and post pipeline, quality tiers, input, bus, flicker, motion adapters (gsap, motion, anime), inspector toggle, library registry | - |
| `src/engine/assets` | 2 | 319 | GLB and texture loader, generated asset manifest | - |
| `src/engine/audio` | 9 | 4,040 | audio engine: Tone and ZzFX boot, ambience layers, sound map, music player | `index.ts` |
| `src/engine/fx` | 9 | 296 | TSL node helpers: glow, dither, wetness, ripples, billboards, line of sight | - |
| `src/engine/materials` | 2 | 90 | shared node materials (additive, surface tint) | - |
| `src/engine/navigation` | 1 | 87 | three-pathfinding navmesh adapter | - |
| `src/engine/physics` | 2 | 145 | Rapier world adapter, three-mesh-bvh adapter | - |
| `src/game` (root files) | 11 | 2,003 | boot, loop (`game.ts`), app flow, camera rig, collapse sequence, feedback, module registry, storage, HUD sync, test hook types | `boot.ts` |
| `src/game/hud` | 48 | 6,575 | HTML/CSS HUD, zustand store, inventory, stations, dialog, minimap, debug view (`hud/debug/`) | `index.ts` |
| `src/game/story` | 4 | 773 | inkjs story runtime and narrator | `index.ts` |
| `src/game/view` | 77 | 11,903 | render views: `level/` (floor, walls, lights, props, weather, air, atmosphere), `actors/` (hero, enemies, weapons, rig), `fx/` (decals, drops, projectiles, particles), cursor, title sculpture | `level/index.ts`, `actors/index.ts`, `fx/index.ts`; contract in `types.ts` |
| `src/types` | 6 | 169 | `.d.ts` for kompute, labyrinthos, sutra, yuka, zzfx, power-assert | - |

### 4.1 Folder dependencies

Simulation side (import statements per edge; every edge stays inside `src/sim`):

```mermaid
flowchart LR
  root["sim root: step, traits, rng, hex, events"]
  systems["sim/systems"]
  level["sim/level"]
  items["sim/items"]
  economy["sim/economy"]
  enemies["sim/enemies"]
  ai["sim/ai"]
  root -->|19| systems
  systems -->|41| root
  root -->|9| level
  level -->|13| root
  root -->|9| items
  items -->|3| root
  root --> economy
  economy --> root
  root --> ai
  ai --> root
  systems --> level
  systems --> items
  systems --> ai
  economy --> items
  level -->|2| enemies
  enemies -->|2| level
```

Engine side:

```mermaid
flowchart LR
  eroot["engine root"]
  audio["engine/audio"]
  phys["engine/physics"]
  nav["engine/navigation"]
  mats["engine/materials"]
  fx["engine/fx"]
  sim["src/sim"]
  audio --> eroot
  audio -->|10| sim
  phys --> eroot
  phys --> sim
  nav --> eroot
  mats --> fx
  eroot -->|2| sim
```

Game side (engine and sim collapsed; red edges close a cycle inside `src/game`):

```mermaid
flowchart LR
  groot["game root: boot, game.ts, flow, storage"]
  hud["game/hud"]
  view["game/view"]
  story["game/story"]
  engine["src/engine"]
  sim["src/sim"]
  groot --> hud
  groot --> view
  groot --> story
  hud -->|"librarySamples to flow"| groot
  view -->|"actors to feedback"| groot
  story -->|"narrator to modules"| groot
  hud -->|"tilesets table"| view
  view -->|"hud/state types"| hud
  hud --> story
  groot -->|18| engine
  hud --> engine
  view -->|58| engine
  groot -->|25| sim
  hud --> sim
  view -->|75| sim
  linkStyle 3,4,5,6,7 stroke:#d1123f
```

Folder cycles found: (1) all of `src/sim` (root, ai, economy, enemies, items, level, systems),
because shared leaf modules (`rng.ts`, `hex.ts`, `curves.ts`, `events.ts`, `actions.ts`,
`usage.ts`) live in the same root folder as the orchestrators (`step.ts`, `create.ts`); inside it a
real two-folder cycle `sim/level` and `sim/enemies`. (2) `src/game` root, `hud`, `view` and
`story`. Both are listed as gaps 2 and 4.

Files over 400 lines at `404506f`: `engine/audio/sounds.ts` 1,334; `engine/audio/layers.ts`
1,119; `engine/audio/engine.ts` 990; `sim/level/generate.ts` 894; `game/game.ts` 808;
`game/view/actors/index.ts` 717; `game/view/level/tilesets.ts` 653; `sim/level/placement.ts` 575;
`sim/systems/enemies.ts` 546; `game/story/index.ts` 513; `sim/systems/player.ts` 510;
`game/hud/debug/librarySamples.ts` 494; `game/hud/debug/parsers.ts` 466; `sim/tuning.ts` 448;
`game/view/fx/fx-tuning.ts` 411; `game/hud/minimap.ts` 409; `sim/systems/combat.ts` 407;
`game/hud/debugAtlas.ts` 405 (all under `src/`; CSS not counted).

## 5. Third-party libraries and their adapters

Rule: one adapter file per library; everything else calls the adapter. `three`, `koota` and `zod`
are the platform and are imported directly (within the layer rules). Versions and licences are
from the installed `node_modules/*/package.json`; "callers" are from the import graph.
`src/engine/libraryRegistry.ts` lists the same libraries for the debug view.

| Library | Version | Licence | Adapter | Called by |
|---|---|---|---|---|
| `koota` | 0.6.6 | ISC | core: `src/sim/traits.ts`, `src/sim/create.ts` | sim systems; views read stores (`game/view/fx/shared.ts`) |
| `zod` | 4.6.7 | MIT | core: `src/sim/level/schema.ts`, `src/sim/save.ts`, `src/game/storage.ts` | parse at load and boot |
| `three` | 0.187.0 | MIT | core, only `three/webgpu`, `three/tsl`, `three/addons` | engine and game |
| `pure-rand` | 8.4.2 | MIT | `src/sim/rng.ts` | sim; seeded view noise in `game/view/level/**` |
| `simplex-noise` | 4.0.3 | MIT | `src/sim/level/generate.ts` | `sim/level/index.ts` |
| **`@yantra-core/sutra`** | 1.8.0 | **AGPL-3.0** | `src/sim/ai/sutraRules.ts` | `sim/systems/tactics.ts` |
| `yuka` | 0.7.8 | MIT | `src/sim/ai/yukaAgent.ts` | `sim/systems/tactics.ts` |
| `kompute` | 1.13.0 | MIT | `src/sim/ai/komputeSteering.ts` | debug view only |
| **`labyrinthos`** | 1.1.2 | **AGPL-3.0** | `src/sim/level/labyrinthosAdapter.ts` | `sim/level/labyrinth.ts` |
| `three.quarks` | 0.18.0 | MIT | `src/game/view/fx/quarks.ts` | `game/game.ts` |
| `@pixiv/three-vrm` | 3.6.1 | MIT | `src/game/view/actors/vrmLoader.ts` | nobody (dead, bead `Collex-a5x`) |
| `stats-gl` | 4.2.3 | MIT | `src/game/hud/statsOverlay.ts` | `game/game.ts` |
| `@dimforge/rapier3d-compat` | 0.21.0 | Apache-2.0 | `src/engine/physics/rapier.ts` | `game/game.ts` (stepped, never read: `Collex-a2n`) |
| `three-mesh-bvh` | 0.10.1 | MIT | `src/engine/physics/bvh.ts` | `game/game.ts`, `game/view/level/index.ts` |
| `three-pathfinding` | 1.3.0 | MIT | `src/engine/navigation/pathfinder.ts` | `game/view/level/index.ts` (built, never queried: `Collex-meq`) |
| `d3` | 7.9.2 | ISC | `src/game/hud/inventoryViz.ts` | `game/hud/inventory.ts` |
| **`gsap`** | 3.15.1 | **GSAP Standard licence, not open source** | `src/engine/gsapUi.ts` | `game/hud/currencies.ts`, `game/hud/dialog.ts` |
| `motion` | 15.0.3 | MIT | `src/engine/motion.ts` | `game/hud/index.ts`, `game/hud/dialog.ts` |
| `animejs` | 5.1.0 | MIT | `src/engine/animeThree.ts` | `game/view/actors/index.ts` |
| `@fontsource/noto-sans` | 5.3.1 | OFL-1.1 | `src/game/hud/index.ts` (CSS imports) | - |
| `inkjs` | 2.4.0 | MIT | `src/game/story/index.ts` | `game/story/narrator.ts`, loaded by `game/registry.ts` |
| `tone` | 15.1.22 | MIT | `src/engine/audio/boot.ts` | `engine/audio/index.ts` |
| `zzfx` | 1.4.0 | MIT | `src/engine/audio/boot.ts` | `engine/audio/index.ts` |
| `xstate` | 5.33.5 | MIT | `src/game/flow.ts` | `game/game.ts` |
| `zustand` | 5.1.0 | MIT | `src/game/hud/index.ts` (`zustand/vanilla`) | `game/game.ts` |
| `nanoevents` | 10.0.0 | MIT | `src/engine/bus.ts` | `game/game.ts`, `game/view/level/index.ts`, `engine/inspectorToggle.ts`, `game/hud/debug/inspectorTab.ts` |
| `idb-keyval` | 6.3.0 | Apache-2.0 | `src/game/storage.ts` | `game/boot.ts`, `game/game.ts` |

Bold rows conflict with `AGENTS.md` rule 6 or with publishing the public repository without
offering the game under AGPL terms; the owner decides (bead `Collex-reg`). The debug view's
`game/hud/debug/librarySamples.ts` and `inkTab.ts` import several libraries directly (gap 3).

## 6. Runtime communication

### 6.1 Frame flow

`src/game/game.ts`, function `loop`, once per `requestAnimationFrame`:

```mermaid
sequenceDiagram
  participant RAF as requestAnimationFrame
  participant Loop as game.ts loop
  participant Input as engine/input.ts
  participant Sim as sim/step.ts
  participant Views as game/view modules
  participant Audio as engine/audio
  participant Store as HUD store (zustand)
  participant Pipe as engine/look.ts pipeline
  RAF->>Loop: now
  Loop->>Input: readInput: held, pressed, pointer, gamepad
  Input-->>Loop: Actions (move, aim, attack, dodge, interact) plus queued Commands
  loop while accumulator >= 1/60 s, at most 3 steps
    Loop->>Sim: step(sim, actions)
    Sim-->>Loop: sim.events (SimEvent list of this step)
  end
  Loop->>Views: update(sim, events, frame with alpha)
  Loop->>Audio: handle(events), update(listener, mix)
  Loop->>Store: setState(patch from hudSync.build)
  Loop->>Pipe: render()
```

`alpha = accumulator / STEP` interpolates `PrevPosition` and `Position` for rendering. In test
mode (`?test=1`) the loop is not started; `window.__game.step(n)` and `frame()` drive it.

### 6.2 How simulation events reach views, audio, story and HUD

There is no publish-subscribe between simulation and presentation. `step()` clears and fills
`sim.events` (`src/sim/events.ts`, type `SimEvent`); `game.ts` copies them into `frameEvents` and
hands the list, once per rendered frame, to each consumer by direct call. The HUD never sees the
simulation: `hudSync.ts` builds a patch and the loop writes it into the zustand store. The HUD sends
user intents back through the `HudIntents` callbacks (`src/game/hud/state.ts`), which queue
`Command`s for the next step. `engine/bus.ts` (nanoevents) carries only `level:built` (level view
to Rapier) and the debug inspector messages.

```mermaid
flowchart LR
  step["sim step()"] -->|"sim.events"| loop["game.ts frameEvents"]
  loop -->|"update(sim, events, frame)"| views["views: level, actors, fx"]
  loop -->|"handle(events)"| audio["AudioEngine"]
  loop -->|"update(sim, events)"| narr["Narrator (story)"]
  loop -->|"feedback(events)"| cam["camera shake, hit-stop, flash"]
  loop -->|"hudSync.build"| store[("zustand HUD store")]
  store -->|"subscribe"| hud["HTML HUD"]
  hud -->|"HudIntents: command, flow, settings"| loop
  loop -->|"actions.commands"| step
  views -->|"gameBus level:built"| rapier["Rapier adapter"]
```

### 6.3 App flow

The xstate machine in `src/game/flow.ts` owns which screen is shown. The simulation's own
`Run.flow` field reports death; `game.ts` sends `DIED` when it reads `dead`.

```mermaid
stateDiagram-v2
  [*] --> title
  title --> playing: START
  playing --> paused: PAUSE
  playing --> dead: DIED
  playing --> title: TITLE
  paused --> playing: RESUME
  paused --> title: TITLE
  paused --> dead: DIED
  dead --> playing: RESPAWN
  dead --> title: TITLE
```

Test mode sends `START` at creation, so tests begin in `playing`.

### 6.4 Level change

```mermaid
sequenceDiagram
  participant Sim as sim/systems/flow.ts
  participant Loop as game.ts
  participant Views as view factories (game/registry.ts)
  participant Bus as engine/bus.ts
  participant Audio as AudioEngine
  Sim->>Sim: interactStep at exit: loadLevel, buildLevel(scene, levelSeed), enterLevel
  Sim-->>Loop: event level (first in sim.events)
  Loop->>Loop: fade to 1, rebuilding = true
  Loop->>Views: dispose old views, build new ones from the factories
  Views->>Bus: emit level:built
  Bus->>Loop: Rapier rebuildLevel (not in test mode)
  Loop->>Audio: setScene(theme, depth, lights)
  Loop->>Loop: camera fly-by or snap, fade back to 0
```

### 6.5 Save and load

```mermaid
sequenceDiagram
  participant Boot as game/boot.ts
  participant Store as game/storage.ts (idb-keyval)
  participant Game as game/game.ts
  participant Save as sim/save.ts
  Boot->>Store: loadSettings, loadRawSave, loadStory
  Boot->>Game: createGame(rawSave, settings)
  Game->>Save: parseSave(raw): migrate v1 to v2, zod check
  Save-->>Game: SaveData or null (null starts a fresh run)
  Game->>Game: createSim with seed and save
  loop every 12 s, on tab hide, on dispose
    Game->>Save: toSave(sim)
    Game->>Store: storeSave, storeStory(narrator.save)
  end
```

Test mode neither loads nor writes saves.

### 6.6 Test hooks

`window.__game` (type `GameHooks` in `src/game/hooks.ts`, wired in `src/game/boot.ts`) exists with
`?test=1` or in dev builds, in production builds too when `?test=1` is set (the e2e test runs on
`vite preview`): `ready`, `error`, `snapshot()`, `step(n)`, `frame()`, `setActions(a)`,
`setCamera(name)`, `bench(frames)`, and `probe()` (nearest enemy, stations, exit, open station;
not part of the snapshot).

## 7. Data

### 7.1 ECS traits and stores

World traits (`src/sim/traits.ts`): `Clock` (seed, tick), `Run` (scene, depth, flow, ratings,
counters, level, XP), `Inventory`, `VendorStock`, `PaintGrid`. Entity traits: `Position`,
`PrevPosition`, `Facing`, `Velocity`, `Body`, `Health`, `IsPlayer`, `Player`, `Enemy`, `Tactic`,
`Corpse`, `Projectile`, `Drop`, `PropEntity`, `Decoy`. Beside the world, `Sim`
(`src/sim/sim.ts`) holds the static `level`, the flow-field `nav` grid and the step's `events`.
Presentation state lives in the zustand HUD store (`HudState`, `src/game/hud/state.ts`) and the
xstate flow actor; neither is read by the simulation.

### 7.2 Level data

`Level` (`src/sim/level/schema.ts`, zod `LevelSchema`, `GENERATOR_VERSION = 1`): `theme`, `seed`,
`depth`, grid size `w` by `h` (8 to 220), per-cell `tiles` and `surface` arrays (odd-r hex grid),
`rooms` with zones, `links`, `props`, `lights`, enemy `spawns`, `stations`, `start`, `exit`.
Built by `buildLevel(scene, seed, depth)` in `src/sim/level/index.ts`; the seed comes from
`levelSeed(seed, scene, depth, sectorsCleared)` in `src/sim/systems/flow.ts`. Goldens:
`tests/golden/levels.json`.

### 7.3 Save format

`SaveData` version 2 (`SAVE_VERSION`, `src/sim/save.ts`): `seed`, `inventory` (items, equipped,
stims, currencies, `nextId`), `run` (kills, deaths, sectors cleared, best depth, compliance,
friction, fellFor, level, XP). Version 1 saves migrate to level 1 with 0 XP. IndexedDB keys
(`src/game/storage.ts`): `collex.save.v1` (holds format 2), `collex.settings.v1`,
`collex.story.v1` (ink state JSON).

### 7.4 Asset and story pipeline

```mermaid
flowchart LR
  manifest["assets-src/manifest.json"] --> fetch["npm run assets:fetch and scripts/fetch-*.mjs"]
  fetch --> raw["assets-src/raw/ (gitignored)"]
  raw --> build["npm run assets:build: gltf-transform, meshopt, sharp WebP"]
  build --> lint["scripts/asset-lint.mjs per GLB"]
  build --> pub["public/assets/ (committed)"]
  build --> gen["src/engine/assets/manifest.ts"]
  gen --> loader["src/engine/assets/loader.ts"]
  pub --> loader
  sources["assets-src/SOURCES.md"] -.->|"licence record"| manifest
  ink["story/*.ink"] --> sb["npm run story:build"]
  sb --> sj["public/story/collex.json"]
```

## 8. Build, test and delivery

### 8.1 What `npm run verify` runs

```mermaid
flowchart LR
  tc["tsc --noEmit"] --> lint["biome check"]
  lint --> unit["vitest run (tests/unit)"]
  unit --> br["vitest browser (tests/browser, Chromium, SwiftShader)"]
  br --> build["vite build"]
  build --> e2e["playwright (tests/e2e on vite preview, forceWebGL)"]
  e2e --> os["openspec validate --all"]
```

Each step stops the chain on failure (`package.json`, script `verify`).

| Test kind | Where | Runner | Notes |
|---|---|---|---|
| unit, property, Node integration | `tests/unit/**/*.test.ts` | `vitest.config.ts` | includes `sim-purity.test.ts` and `architecture/boundaries.test.ts` |
| browser integration | `tests/browser/*.browser.test.ts` | `vitest.browser.config.ts` | Chrome channel, SwiftShader flags |
| end to end | `tests/e2e/boot.spec.ts` | `playwright.config.ts` | 640 x 360, goldens in `tests/golden/`, WebGL 2 path |
| benchmarks | `tests/bench/*.bench.ts` | `npm run bench` | not in verify |
| level goldens | `tests/golden/levels.json` | unit tests | exact |

### 8.2 CI/CD today

There is none. The repository has no `.github/` folder, no workflow and no git hooks; nothing
gates a commit or a merge, and nothing deploys. Agents work on `main` (owner's instruction,
`AGENT_HANDOFF.md`), run `npm run verify` by hand, and the owner pushes. `scripts/build-stable.sh`
builds the last commit into `dist-stable/` for local play while agents edit. `GAME.md` names GitHub
Pages as the assumed host; no public URL is set.

### 8.3 Target pipeline

Not built; it needs the owner's go-ahead because it runs on every push (bead: "Set up CI").

```mermaid
flowchart TD
  pr(["Pull request or push"]) --> setup["checkout, Node 22.20, npm ci"]
  setup --> checks["typecheck, biome, vitest unit incl. boundaries"]
  checks --> brt["vitest browser (SwiftShader)"]
  brt --> bld["vite build with BASE_PATH"]
  bld --> size["bundle size check against GAME.md budgets"]
  bld --> e2e["playwright e2e on forceWebGL"]
  checks --> spec["openspec validate --all"]
  checks --> alint["asset lint on changed GLBs"]
  merge(["Merge to main"]) --> deploy["build, upload dist, deploy to GitHub Pages"]
  deploy --> smoke["smoke test on public URL with test=1 and forceWebGL=1"]
  nightly(["Nightly"]) --> soak["npm run bench and soak test, report only"]
  owner(["Owner machine, real GPU"]) --> gpu["WebGPU look check, golden review, frame budget by eye"]
```

CI runners have no GPU: everything above runs on the WebGL 2 fallback with software rendering.
The WebGPU path, real frame times against the `GAME.md` tiers and look sign-off stay on the
owner's machine (`AGENTS.md`, agent platform notes).

## 9. Modularity rules

A new module follows all of these; `boundaries.test.ts` enforces the ones marked (T).

1. One folder per module, named for what it does; one `index.ts` as its only public entry. Shared
   types may live in a declared contract file (`types.ts`, `schema.ts`) that others import by name.
2. Numbers that a designer would tune live in the module's own `tuning.ts` (as `sim/items/tuning.ts`,
   `sim/level/tuning.ts`, `game/view/actors/tuning.ts` do).
3. No reaching into another module's internal files; import its `index.ts` or contract file.
4. Every third-party library sits behind one adapter file; nobody else imports it (T). A new
   package is added to `ADAPTERS` in the test with its adapter, or to `CORE` by owner decision.
5. `src/sim` imports neither `src/engine`, `src/game`, `three` nor browser-only packages (T), and
   has no `Math.random(` or `Date.now(` (T; `tests/unit/sim-purity.test.ts` also bans
   `performance.now` and DOM globals).
6. `src/engine` never imports `src/game` (T). Nobody imports the bare `three` entry (T).
7. Views, HUD, audio and story read simulation state and events and never write them. Changes to
   game state travel as `Command`s into the next `step()`.
8. Simulation systems talk through ECS traits and the `sim.events` list, not through the bus.
   The bus (`engine/bus.ts`) is for presentation and debug messages only.
9. View modules implement `View` (`src/game/view/types.ts`) and are created by a `ViewFactory`
   listed in `src/game/registry.ts`; heavy modules load with dynamic `import()`. Hot swap as built:
   `boot.ts` accepts HMR updates of `registry.ts`, `view/level/index.ts` and
   `view/actors/index.ts` and calls `game.hotSwapViews`, which disposes and rebuilds all views
   without touching the simulation. The per-system `create/serialize/hydrate` contract in the
   `hot-swap-modules` skill is not implemented.

## 10. Gaps between the code and these rules

Ordered by value. Numbers match the comments in the test's allowlist. Each group has a bead,
named at the end of its item.

1. **Rendering writes game state.** `src/game/game.ts:530` and `:532` (god mode) set `Health` and
   `Player` from `present()`; `src/game/game.ts:202` runs `runDebugSandbox(sim, action)`
   (`src/sim/debugSandbox.ts`), which changes the world outside `step()`. Both break `AGENTS.md`
   rule 3 and determinism of a recorded input list. Fix: debug actions become `Command`s handled
   inside `step()`. Bead `Collex-14c`.
2. **`src/sim` is one big folder cycle.** Leaf modules (`rng.ts`, `hex.ts`, `curves.ts`,
   `events.ts`, `actions.ts`, `usage.ts`, `traits.ts`) share the root folder with the orchestrators
   (`step.ts`, `create.ts`, `save.ts`), so every sub-folder imports the root and the root imports
   every sub-folder. Real two-folder cycle: `sim/level/placement.ts:10-11` imports
   `sim/enemies`, while `sim/enemies/ecology.ts:11` and `sim/enemies/tilesets.ts:9` import
   `sim/level/schema.ts` and `sim/level/tuning.ts`. Fix: move leaf modules to `src/sim/core/`;
   pass the ecology into placement as data, or move `SectorTheme` to the schema. Bead `Collex-1mh`.
3. **Libraries imported outside their adapters** (allowlist, 10 entries).
   `src/game/hud/debug/librarySamples.ts` imports `d3`, `idb-keyval`, `inkjs`, `nanoevents`,
   `simplex-noise`, `tone`, `zzfx`, `zustand`; `src/game/hud/debug/inkTab.ts` imports `d3`;
   uncommitted `src/game/hud/character/*` imports `d3-*` sub-packages (in flight,
   `openspec/changes/character-screen`). Fix: samples call adapters (add the missing adapter
   functions); give the HUD one d3 adapter. Bead `Collex-uwl`.
4. **`src/game` folder cycle.** `game/hud/debug/librarySamples.ts:42` imports `game/flow.ts`;
   `game/view/actors/index.ts:37` imports `game/feedback.ts`; `game/story/narrator.ts:4` imports
   `game/modules.ts`; `game/view/actors/index.ts:38` and `game/view/actors/labels.ts:9` import
   `game/hud/state.ts`; `game/hud/worldMap.ts:11` and `game/hud/debug/atlasTabs.ts:7` import
   `game/view/level/tilesets.ts`. Fix: a `src/game/contracts/` folder for `Narrator`, `View`,
   HUD label types and `FeedbackOptions`; the tileset table moves to a data module both read.
   Bead `Collex-4y4`.
5. **Deep imports and folders without an entry.** 121 imports at `404506f` bypass an `index.ts`:
   72 into `sim/level/schema.ts`, 32 into `sim/items/types.ts` (both acceptable as declared
   contract files once rule 1 says so), and 17 others: `hud/state.ts` (6: `game/flow.ts`,
   `game/storage.ts`, `game/game.ts`, `game/hudSync.ts`, `view/actors/index.ts`,
   `view/actors/labels.ts`), `engine/audio/api.ts` (3: `game/game.ts:2`, `game/modules.ts:1`,
   `game/registry.ts:1`), `hud/introLoader.ts` (`game/boot.ts:8`), `hud/statsOverlay.ts`
   (`game/game.ts:29`), `hud/strings.ts` (`game/hudSync.ts:10`), `story/probe.ts`
   (`hud/debug/inkTab.ts:24`), `story/narrator.ts` (`game/registry.ts:57`),
   `engine/audio/musicPlayer.ts` (`hud/debugAtlas.ts:13`), `sim/level/labyrinthosAdapter.ts`
   (`hud/debug/librarySamples.ts:39`), `sim/level/tuning.ts` (`sim/enemies/tilesets.ts:9`).
   Folders with no `index.ts` at all: `sim/ai`, `sim/enemies`, `sim/systems`, `engine/assets`,
   `engine/fx`, `engine/materials`, `engine/navigation`, `engine/physics`. Fix: add entries,
   re-export, then extend the test with a deep-import rule. Bead `Collex-ryi`.
6. **Files over 400 lines** (section 4.1 lists 18). Proposed splits: `engine/audio/sounds.ts` by
   sound family (combat, movement, UI, props); `engine/audio/layers.ts` into layer definitions
   (data) and the layer mixer; `engine/audio/engine.ts` into context and bus setup, event-to-sound
   mapping, listener update; `sim/level/generate.ts` into macro layout, rooms, elevation and
   moisture fields, decoration; `game/game.ts` into loop and timing, input-to-actions, feedback,
   test hooks, debug intents; `game/view/actors/index.ts` into actor pool, per-kind sync and
   labels; `game/view/level/tilesets.ts` into tileset data and lookups; `sim/level/placement.ts`
   into roster choice and position choice; `sim/systems/enemies.ts` and `player.ts` per state;
   `game/story/index.ts` into runtime and tag handling; `sim/tuning.ts` per system. The two debug
   files and `fx-tuning.ts` are data and lower priority. Bead `Collex-uoy`.
7. **Dead wiring.** `engine/bus.ts` declares `combat:burst` (one listener in `game/game.ts:234`, no
   emitter: `game.ts:613` calls `quarksFx.burst` directly) and `module:hotswap` (no emitter, no
   listener). `game/view/actors/vrmLoader.ts` has no caller. Rapier is stepped and never read;
   the three-pathfinding navmesh is built and never queried (existing beads `Collex-a5x`,
   `Collex-a2n`, `Collex-meq`). `src/engine/libraryRegistry.ts` omits `rot-js` once it lands and
   names `game/story/narrator.ts` as an inkjs module although only `game/story/index.ts` imports
   inkjs. The `hot-swap-modules`, `game-systems` and `verify-game` skills disagree with the code
   (section 12). Bead `Collex-dq2`.
8. **No CI.** Nothing runs `npm run verify` or the boundary test on a push (section 8.2). Bead `Collex-wwz`.

## 11. How to keep this file current

- `npm run arch:report` (`scripts/arch-report.mjs`) prints, to stdout only, the module catalogue,
  folder edges, a layer-level Mermaid graph, folder cycles, layer violations, deep imports,
  package users and files over 400 lines. It never edits this file. To describe a commit rather
  than the working tree: `git archive HEAD src | tar -x -C <dir>` and
  `node scripts/arch-report.mjs <dir>`.
- Generated sections: 4 (tables, counts, cycles, big files), the counts in 3, and gaps 2, 4, 5
  and 6. Hand-written sections: everything else; re-check them against the named files when you
  change those files.
- `tests/unit/architecture/boundaries.test.ts` fails on any new violation and on any allowlist
  entry that no longer matches. When you fix a gap, delete its allowlist entries and its item in
  section 10 in the same commit.
- Adding a library: add its adapter, its row in section 5, its entry in `ADAPTERS` in the test and
  in `src/engine/libraryRegistry.ts`.
- Update the commit id at the top whenever the generated sections are refreshed.

## 12. Where skills and AGENTS.md disagree with the code

| Document | Says | Code |
|---|---|---|
| skill `hot-swap-modules` | systems are `create(ctx)` modules with `serialize`/`hydrate`, swapped through `registry.replace` | not built; `src/game/boot.ts` rebuilds all views through `game.hotSwapViews`; sim systems are plain functions in a fixed order in `src/sim/step.ts` |
| skill `game-systems` | nanoevents carries one-shot events between systems | systems emit into `sim.events` (`src/sim/events.ts`); the bus carries only `level:built` and debug messages |
| skill `verify-game` | test hooks are absent from production builds | `src/game/boot.ts` exposes them with `?test=1` in any build; e2e relies on it |
| `AGENTS.md`, Architecture in brief | hook list without `probe()` | `GameHooks.probe()` exists (`src/game/hooks.ts`) |
| `AGENTS.md`, Default picks | navigation with `recast-navigation`, physics with Rapier | the simulation moves on its own flow field (`src/sim/nav.ts`) and hex collision; the `three-pathfinding` navmesh and the Rapier world are built and unused |
| `AGENTS.md` rule 6 | free and open source packages only | `gsap` (GSAP Standard licence) is installed and used (bead `Collex-reg`) |
| `AGENTS.md` rule 12 | branch and pull request | the owner works on `main` (bead `Collex-jv3`) |
