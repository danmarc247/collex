# ARCHITECTURE

How Collex is put together: layers, modules, how they talk, where data lives, how the game is
built, tested and (in future) delivered, and the rules that keep it modular. Every statement about
the code names a file. The numbers come from `npm run arch:report` on the Build 138 working tree
(HEAD `de0b97e`, 19 Dec 2026: 277 TypeScript files, 46,439 lines).

## 1. Purpose and how to read this file

Read it after `AGENTS.md` and before changing how modules connect. Sections 2 to 8 describe what
is built and how it is verified; section 9 lists the rules a new module must follow; section 10
lists where the code breaks those rules today; section 11 lays out the target domain folder
structure and evolution roadmap; section 12 says how to keep this file true; section 13 lists
where `AGENTS.md` or a skill disagrees with the code.

| Document | Holds | Wins when it disagrees with this file? |
|---|---|---|
| `AGENTS.md` | binding rules for every agent | yes |
| `MOOD.md` -> `DESIGN.md` | upstream aesthetic essence, colour/typography/motion tokens, 3D art direction | yes, for visual design tokens |
| `openspec/` | what the game should do (behaviour) | yes, for behaviour |
| Beads (`npx bd`) | open work and project memory | yes, for work |
| `AGENT_HANDOFF.md` | state of the checkout, in-flight work, decisions | yes, for current state |
| `ARCHITECTURE.md` (this file) | structure, dependencies, data flow, pipeline, domain roadmap | for structure |
| `.agents/skills/*` | recipes and exact APIs | the code wins; fix the skill |

Diagrams are Mermaid, which GitHub renders. Section 4 and the gap counts in section 10 come from
`npm run arch:report` (section 12).

## 2. System context

```mermaid
flowchart LR
  player(["Player"]) -->|"keyboard, mouse, gamepad"| browser["Browser tab: Collex"]
  browser -->|"static files"| host["Static host (GitHub Pages, planned)"]
  browser -->|"saves, settings, story state"| idb[("IndexedDB")]
  owner(["Owner"]) -->|"GAME.md, MOOD.md, DESIGN.md, sign-off"| repo["Git repository on GitHub"]
  agents(["Coding agents: Claude Code, Codex, Antigravity"]) -->|"commits on main"| repo
  agents --> tools["npm scripts, Vitest, Playwright, OpenSpec, Beads"]
  tools --> repo
  repo -.->|"no pipeline yet (section 8)"| host
```

The game is a static web app: no server, no accounts (`GAME.md`). Everything it needs at run time
comes from its own origin (`public/`, the Vite bundle) and the browser's IndexedDB
(`src/game/storage.ts`). Visual and typographic decisions flow downstream from `MOOD.md` into
`DESIGN.md` tokens, which govern both the HTML/CSS HUD and 3D world-space telemetry.

## 3. Layers and the dependency rule

The [play widget registrations](src/game/hud/playWidgets.ts) set the order of ten
built-in readouts in four HUD zones. Extensions such as the finale refusal notice
use the same registry. Registration changes replace the ordered list, so ordinary
HUD updates reuse it. Removing a widget skips its pending update. New registrations
join the next dispatch. Inventory owns its ticker, charts, tabs and rig preview.
HUD teardown calls the inventory disposer even when another widget fails.

Each simulation world owns its enemy steering buffers, pack rallies and marked-attack
scheduler through weak keys. The enemy loop prepares those buffers once per step.
Sector abilities use the same world's scheduler so a second simulation cannot displace
a pending attack. The [collection test](tests/unit/sim/worldCollection.test.ts) runs
Node with explicit garbage collection in a child process. It checks 20 destroyed
worlds and their tactics, attack and skill caches while one control world stays live.

Library usage totals span the browser session, including calls made before a world
exists. Only `src/shared/usage.ts` owns the bounded package-name counters. Simulation
adapters report calls through `src/sim/usage.ts`, which exports only `markUsed`.
The source scan and dependency graph reject direct simulation imports of the
diagnostic store. No world reference enters the session counters.

```mermaid
flowchart TD
  design["Upstream Design Layer: MOOD.md -> DESIGN.md"] -.->|"tokens & art direction"| game
  game["src/game: boot, loop, flow, views, HUD, story player, test hooks"]
  engine["src/engine: renderer, post, input, audio, loaders, physics, nav, motion adapters"]
  sim["src/sim: pure deterministic simulation, generators, hubs, tracery lore, schemas"]
  types["src/types: .d.ts for untyped packages"]
  buildts["src/build.ts: BUILD constant"]
  story["story/*.ink"] -->|"npm run story:build"| pub["public/story/collex.json"]
  game --> engine
  game --> sim
  game --> buildts
  engine --> sim
  game -->|"fetch at boot"| pub
  scripts["scripts/*.mjs: assets, story, screenshots, arch report"] -.->|"writes"| pub
  tests["tests/: unit, browser, e2e, bench"] -.->|"imports"| sim
  tests -.-> engine
  tests -.-> game
```

Arrows point from importer to imported. No arrow may point upward: `src/sim` imports neither
`src/engine` nor `src/game`, and `src/engine` does not import `src/game`. The import graph from
`npm run arch:report` has zero layer boundary violations;
`tests/unit/architecture/boundaries.test.ts` enforces this rule continuously.

| Module | Responsibility | May import | Must not import | Entry file | Size (files / lines) |
|---|---|---|---|---|---|
| `src/build.ts` | build number constant (`BUILD`, `BUILD_LABEL`) | none | `src/*` | `src/build.ts` | 1 / 8 |
| `src/sim` | game state in the koota ECS world, fixed 1/60 s step, level generation, 5 Outpost hubs, deterministic Tracery lore, items, economy, AI, save schema | koota, zod, pure-rand, simplex-noise, sutra, yuka, kompute, labyrinthos, rot-js, tracery-grammar (each via its adapter) | `three`, DOM, browser-only packages, `src/engine`, `src/game`, `Math.random`, `Date.now`, `performance.now` | `src/sim/step.ts` (`step`), `src/sim/create.ts` (`createSim`) | 68 / 12,392 |
| `src/engine` | WebGPU renderer and post pipeline, quality tiers, input devices, audio, asset loader, TSL helpers, lazy Rapier & BVH physics adapters, pathfinding navmesh adapter, UI motion adapters, event bus | `src/sim` (types and pure helpers), `three/webgpu`, `three/tsl`, `three/addons`, its adapters' libraries | `src/game` | `src/engine/renderer.ts`, `src/engine/look.ts`, `src/engine/audio/index.ts` | 38 / 6,786 |
| `src/game` | boot, frame loop, app flow & modal overlay machines, camera, view modules (chunked level, actors, lazy VRM loader, fx + `WorldTextLayer`), HTML HUD, story player, storage, test hooks | `src/sim`, `src/engine`, `src/build.ts`, `three/*` | nothing above it; views and HUD must not write game state | `src/game/boot.ts` (from `index.html`) | 163 / 27,068 |
| `src/types` | type declarations for untyped packages | none | runtime code | - | 7 / 185 |
| `story/` | ink sources of the four acts | ink `INCLUDE` | - | `story/collex.ink` | 9 / 3,029 |
| `scripts/` | Node tools: asset fetch and build, asset lint, story build, screenshots, playtest, stable build, arch report, plan compiler | Node, dev dependencies | `src/` at run time (they read files, they do not import game code) | one file per tool | 19 files |
| `tests/` | unit and Node integration, browser integration, e2e, benchmarks, goldens | everything | - | `vitest.config.ts`, `vitest.browser.config.ts`, `playwright.config.ts` | 65 `.ts` files |

## 4. Module catalogue (as built)

Every folder two levels deep under `src/`. "Entry" is the folder's `index.ts`; a dash means the
folder has none and callers import its files directly (gap 5).

| Folder | Files | Lines | Responsibility | Public entry |
|---|---:|---:|---|---|
| `src/build.ts` | 1 | 8 | build number metadata | - |
| `src/sim` (root files) | 15 | 2,086 | step order, sim creation, traits, events, actions, save schema, RNG, hex maths, flow-field nav, tuning, curves, debug sandbox | - (`step.ts`, `create.ts`, `traits.ts`, `events.ts`, `save.ts`) |
| `src/sim/ai` | 3 | 400 | enemy intent rules (Sutra), steering (Yuka, Kompute) | - |
| `src/sim/economy` | 2 | 382 | vendor commands: buy, sell, gamble, scrap, calibrate, reroll, socket | `index.ts` |
| `src/sim/enemies` | 2 | 351 | species ecology and roster per tileset | - |
| `src/sim/items` | 12 | 1,709 | item types, generation, affixes, tiers, drops, stats | `index.ts` |
| `src/sim/level` | 21 | 4,473 | hex sector generator, 5 hand-authored Outpost hubs (`hub.ts`, `hubs/`), `rot-js` cave interiors, placement, schema, validation | `index.ts` |
| `src/sim/lore` | 1 | 91 | deterministic Sector Zero telemetry dispatches and item provenance (`traceryLore.ts`) | - |
| `src/sim/save` | 14 | 1209 | the parts of the save file: types, checks (`schema.ts`, `schemas/`), defaults, writing, restoring, reading old versions (section 7.3) | - (`src/sim/save.ts`) |
| `src/sim/systems` | 12 | 2,900 | per-step systems: player, enemies, tactics, combat, projectiles, props, loot, paint, rating, flow (level load, interact) | - |
| `src/sim/systems/flow` | 16 | 1115 | Zones of Sectors I to III, one folder per Sector: how a floor is built, start, next floor, way out, values for the HUD | - (`src/sim/systems/flowZone.ts`) |
| `src/engine` (root files) | 13 | 1,739 | renderer, look and post pipeline, quality tiers, input, bus, flicker, motion adapters (gsap, motion, anime), inspector toggle, library registry | - |
| `src/engine/assets` | 2 | 383 | GLB and texture loader, generated asset manifest | - |
| `src/engine/audio` | 9 | 4,040 | audio engine: Tone and ZzFX boot, ambience layers, sound map, owner's music loops | `index.ts` |
| `src/engine/fx` | 9 | 296 | TSL node helpers: glow, dither, wetness, ripples, billboards, line of sight | - |
| `src/engine/materials` | 2 | 90 | shared node materials (additive, surface tint) | - |
| `src/engine/navigation` | 1 | 93 | `three-pathfinding` navmesh zone adapter (`pathfinder.ts`) | - |
| `src/engine/physics` | 2 | 145 | lazy Rapier WASM adapter (`rapier.ts`), per-chunk `three-mesh-bvh` adapter (`bvh.ts`) | - |
| `src/game` (root files) | 26 | 2,782 | boot, composition root (`game.ts`), app flow (`flow.ts`), camera rig, collapse sequence, feedback, module registry, storage, HUD sync, test hook types | `boot.ts` |
| `src/game/game` | 31 | 2,561 | the parts `game.ts` connects: start state, saving, input, simulation steps, level change, rendered frame, loop, HUD intents, test hooks (section 6.1) | - |
| `src/game/hud` | 67 | 9,640 | HTML/CSS HUD, zustand store, `overlayMachine.ts` (XState v5 modal machine), character screen (`hud/character/`), minimap + fog of war (`hud/minimap/`), World Sector Atlas (`worldMap.ts`), inventory, stations, dialog, debug view (`hud/debug/`) | `index.ts` |
| `src/game/hudSync` | 20 | 1,711 | the parts `hudSync.ts` connects, one per part of the HUD: they copy values out of the simulation, once per frame (section 6.2) | - |
| `src/game/story` | 4 | 773 | inkjs story runtime and narrator | `index.ts` |
| `src/game/view` | 81 | 14,556 | render views: `level/` (`32×32` chunked floor & walls with per-chunk BVH, lights, props, weather, air, atmosphere), `actors/` (hero, enemies, weapons, rig, lazy `vrmLoader.ts`), `fx/` (decals, drops, projectiles, particles, `WorldTextLayer` in `worldText.ts`), cursor, title sculpture | `level/index.ts`, `actors/index.ts`, `fx/index.ts`; contract in `types.ts` |
| `src/types` | 4 | 102 | `.d.ts` for sutra, tracery-grammar, yuka, zzfx | - |

A file `x.ts` next to a folder `x/` only names the exports; the parts are in the folder. Other modules import the file,
never a part, and no part imports the file.

### 4.1 Folder dependencies

Layer level (folders collapsed to their top-level layer, import statements per edge):

```mermaid
flowchart LR
  engine -->|14| sim
  game -->|4| build_ts
  game -->|95| engine
  game -->|178| sim
```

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
  lore["sim/lore"]
  root -->|19| systems
  systems -->|45| root
  root -->|9| level
  level -->|14| root
  root -->|9| items
  items -->|7| root
  root -->|2| economy
  economy -->|5| root
  root --> ai
  ai -->|3| root
  lore --> root
  systems -->|6| level
  systems -->|5| items
  systems -->|2| ai
  systems --> economy
  systems --> enemies
  economy -->|3| items
  economy --> level
  items -->|2| level
  ai --> level
  level -->|4| enemies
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
  audio -->|2| eroot
  audio -->|10| sim
  phys -->|2| eroot
  phys -->|2| sim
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
  buildts["src/build.ts"]
  groot -->|9| hud
  groot -->|7| view
  groot --> story
  groot --> buildts
  hud -->|"librarySamples to flow"| groot
  view -->|"actors to feedback"| groot
  story -->|"narrator to modules"| groot
  hud -->|"tilesets table"| view
  view -->|"hud/state types"| hud
  hud --> story
  hud -->|3| buildts
  groot -->|17| engine
  hud -->|19| engine
  view -->|59| engine
  groot -->|26| sim
  hud -->|67| sim
  view -->|77| sim
  story -->|8| sim
  linkStyle 4,5,6,7,8 stroke:#d1123f
```

Folder cycles found: (1) `sim`, `sim/ai`, `sim/economy`, `sim/enemies`, `sim/items`, `sim/level`,
`sim/systems`, because shared leaf modules (`rng.ts`, `hex.ts`, `curves.ts`, `events.ts`,
`actions.ts`, `usage.ts`, `traits.ts`) live in the same root folder as the orchestrators
(`step.ts`, `create.ts`); inside it sits a real two-folder cycle between `sim/level` and
`sim/enemies` (`sim/lore` is an acyclic leaf depending only on `sim/rng.ts`). (2) `game`,
`game/hud`, `game/story`, and `game/view`. Both cycles are tracked in section 10 (gaps 2 and 4).

Files over 400 lines (`npm run arch:report`, 21 files under `src/`; CSS not counted):
`engine/audio/sounds.ts` 1,334; `sim/level/generate.ts` 1,314; `engine/audio/layers.ts` 1,119;
`engine/audio/engine.ts` 990; `game/view/actors/index.ts` 748;
`game/view/actors/hero-rig.ts` 706; `game/view/level/tilesets.ts` 653;
`sim/level/placement.ts` 575; `sim/systems/enemies.ts` 546; `game/view/actors/heroMesh.ts` 538;
`sim/systems/player.ts` 522; `game/hud/debug/librarySamples.ts` 518; `game/story/index.ts` 513;
`game/view/actors/hero-geo.ts` 472; `game/hud/debug/parsers.ts` 466;
`game/hud/minimap/overlay.ts` 462; `sim/tuning.ts` 462; `game/view/fx/fx-tuning.ts` 411;
`sim/systems/combat.ts` 411; `game/hud/debugAtlas.ts` 405.

## 5. Third-party libraries and their adapters

Rule: one adapter file per library; everything else calls the adapter. `three`, `koota` and `zod`
are the platform and are imported directly (within the layer rules). Versions and licences are
from the installed `node_modules/*/package.json`; "callers" are from the import graph.
`src/engine/libraryRegistry.ts` tracks runtime usage for the debug view.

| Library | Version | Licence | Adapter | Called by |
|---|---|---|---|---|
| `koota` | 0.6.6 | ISC | core: `src/sim/traits.ts`, `src/sim/create.ts` | sim systems; views read stores (`game/view/fx/shared.ts`) |
| `zod` | 4.6.7 | MIT | core: `src/sim/level/schema.ts`, `src/sim/save/schema.ts`, `src/sim/save/schemas/`, `src/game/storage.ts` | parse at load and boot |
| `three` | 0.187.0 | MIT | core, only `three/webgpu`, `three/tsl`, `three/addons` | engine and game |
| `pure-rand` | 8.4.2 | MIT | `src/sim/rng.ts` | sim (including `sim/lore/traceryLore.ts`); seeded view noise in `game/view/level/**` |
| `simplex-noise` | 4.0.3 | MIT | `src/sim/level/generate.ts` | `sim/level/index.ts` |
| `rot-js` | 2.2.1 | BSD-3-Clause | `src/sim/level/rotAdapter.ts` | `sim/level/labyrinth.ts` (hex caves; `withSeed` preserves determinism) |
| `@homie-rocks/scatter` | 0.1.0 | Apache-2.0 | `src/sim/level/scatterAdapter.ts` | Prop placement disc claims, route clearance and spacing |
| **`@yantra-core/sutra`** | 1.8.0 | **AGPL-3.0** | `src/sim/ai/sutraRules.ts` | `sim/systems/tactics.ts` |
| `yuka` | 0.7.8 | MIT | `src/sim/ai/yukaAgent.ts` | `sim/systems/tactics.ts` |
| `kompute` | 1.13.0 | MIT | `src/sim/ai/komputeSteering.ts` | debug view only (`adapter-only`) |
| `tracery-grammar` | 2.8.4 | ISC | `src/sim/lore/traceryLore.ts` | pure sim lore/telemetry generator (`generateSectorLore`, `generateItemLore`) |
| `three.quarks` | 0.18.0 | MIT | `src/game/view/fx/quarks.ts` | `game/game.ts` |
| `@pixiv/three-vrm` | 3.6.1 | MIT | `src/game/view/actors/vrmLoader.ts` | lazy dynamic `import()` adapter; unused at runtime (no `.vrm` assets ship) |
| `stats-gl` | 4.2.3 | MIT | `src/engine/statsOverlay.ts` | `game/game.ts` |
| `@dimforge/rapier3d-compat` | 0.21.0 | Apache-2.0 | `src/engine/physics/rapier.ts` | lazy dynamic `import()` adapter; not loaded at boot (saves 4.3 MB WASM), invoked on demand from debug Library Lab |
| `three-mesh-bvh` | 0.10.1 | MIT | `src/engine/physics/bvh.ts` | `game/game.ts` (`installBvh`), `game/view/level/index.ts` (per-chunk BVH build/dispose) |
| `three-pathfinding` | 1.3.0 | MIT | `src/engine/navigation/pathfinder.ts` | `game/view/level/index.ts` (zone built from floor meshes; queries not yet wired) |
| `d3` | 7.9.2 | ISC | `src/game/hud/inventoryViz.ts`, `src/game/hud/character/d3Adapter.ts` | `game/hud/inventory.ts`, `game/hud/character/*`; `d3` debug imports in `hud/debug/*` (gap 3) |
| **`gsap`** | 3.15.1 | **GSAP Standard licence, not open source** | `src/engine/gsapUi.ts` | `game/hud/currencies.ts`, `game/hud/dialog.ts` |
| `motion` | 15.0.3 | MIT | `src/engine/motion.ts` | `game/hud/index.ts`, `game/hud/dialog.ts` |
| `animejs` | 5.1.0 | MIT | `src/engine/animeThree.ts` | `game/view/actors/index.ts` |
| `@fontsource/noto-sans` | 5.3.1 | OFL-1.1 | `src/game/hud/index.ts` (CSS imports) | - |
| `inkjs` | 2.4.0 | MIT | `src/game/story/index.ts` | `game/story/narrator.ts`, loaded by `game/registry.ts` |
| `tone` | 15.1.22 | MIT | `src/engine/audio/boot.ts` | `engine/audio/index.ts` |
| `zzfx` | 1.4.0 | MIT | `src/engine/audio/boot.ts` | `engine/audio/index.ts` |
| `xstate` | 5.33.5 | MIT | `src/game/flow.ts`, `src/game/hud/overlayMachine.ts` | `game/game.ts` (`flow.ts`), modal HUD overlay state (`overlayMachine.ts`) |
| `zustand` | 5.1.0 | MIT | `src/game/hud/index.ts` (`zustand/vanilla`) | `game/game.ts` |
| `nanoevents` | 10.0.0 | MIT | `src/engine/bus.ts` | `game/game.ts`, `game/view/level/index.ts`, `engine/inspectorToggle.ts`, `game/hud/debug/inspectorTab.ts` |
| `idb-keyval` | 6.3.0 | Apache-2.0 | `src/game/storage.ts` | `game/boot.ts`, `game/game.ts` |

Bold rows conflict with `AGENTS.md` rule 6 or with publishing the public repository without
offering the game under AGPL terms; the owner decides (bead `Collex-reg`). The debug view's
`game/hud/debug/librarySamples.ts` and `inkTab.ts` import libraries
outside their adapters (gap 3).

## 6. Runtime communication

### 6.1 Frame flow

The [fixed step](src/sim/step.ts) calls optional [simulation phases](src/sim/phases.ts)
after commands, movement, combat and world updates, in that order. Each world takes
one schedule snapshot at the start of the tick. Within each stage, lower priority
numbers run first and ties use the ID’s UTF-16 code units. New registrations take
effect on the next tick. Disposal immediately cancels any pending turn. Destroying
a world releases all callbacks in reverse order, even if a disposer throws.
The content registry also caches sector order until registration or reset.

`src/game/game.ts` creates the parts of the running game, connects them and disposes them. Each part
is a `createX(deps)` in `src/game/game/` that owns its state; none of them imports `game.ts`:

| Part | Modules |
|---|---|
| Time | `loop.ts` (real time, fixed steps), `simSteps.ts` (commands in, one step, events out), `present.ts` (one rendered frame; its order is written there) |
| Input | `playerInput.ts` (devices to `Actions`), `clickOrders.ts` (left button), `targets.ts` (what is under the cursor), `autoplay.ts` |
| Level | `startState.ts`, `levelViews.ts` (build, travel, fade), `heroPosition.ts`, `worldTerminal.ts`, `hubAccess.ts` (stations, shortcuts) |
| Screen and sound | `viewport.ts`, `screenFeedback.ts`, `zoneTension.ts`, `tensionMusic.ts`, `audioMix.ts`, `titleView.ts`, `hudFrame.ts`, `storyFrame.ts` |
| Player and page | `intents/` (flow, settings, story, debug), `saving.ts`, `pageEvents.ts` |
| Tests | `testHooks.ts`, `bench.ts` |

`game/loop.ts`, once per `requestAnimationFrame`:

```mermaid
sequenceDiagram
  participant RAF as requestAnimationFrame
  participant Loop as game/loop.ts, game/present.ts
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

Debug console actions and god mode travel the same way: queued as `Command`s, applied inside
`step()`; `present()` no longer writes god-mode health or energy.

`alpha = accumulator / STEP` interpolates `PrevPosition` and `Position` for rendering. In test
mode (`?test=1`) the loop is not started; `window.__game.step(n)` and `frame()` drive it.

### 6.2 How simulation events reach views, audio, story, WorldTextLayer and HUD

There is no publish-subscribe between simulation and presentation. `step()` clears and fills
`sim.events` (`src/sim/events.ts`, type `SimEvent`); `game/simSteps.ts` keeps them and
`game/present.ts` hands the list, once per rendered frame, to each consumer by direct call.

- **`WorldTextLayer`** (`src/game/view/fx/worldText.ts`, owned by `FxView` in
  `src/game/view/fx/index.ts`): consumes combat `hit`, `crit`, `death`, and loot/event `SimEvent`s
  to drive a pre-allocated pool (18 slots on low tier, 36 on mid/high) of WebGPU-compatible
  `THREE.Sprite` + `SpriteNodeMaterial` + high-DPI `CanvasTexture` callouts styled with
  `DESIGN.md` typography (`Inter` / `IBM Plex Mono`) and 6-tier rarity tokens, avoiding per-hit GPU
  allocations.
- **HUD**: never sees the simulation directly. `hudSync.ts` builds a patch and the loop writes it
  into the zustand store. Each part of the HUD has a module in `hudSync/`, which hands out the object
  of the last frame until one of its values changes. `enemies.ts` is the only pass over the enemies
  and also feeds the boss bar, the clearance gauge and the minimap. The HUD sends user intents back
  through `HudIntents` callbacks (`src/game/hud/state.ts`), which queue `Command`s for the next step.
- **Event bus**: `engine/bus.ts` (nanoevents) carries only presentation and debug messages
  (`level:built`, `stats:toggle`, `debug:inspector*`, plus the unused `combat:burst` subscription).

```mermaid
flowchart LR
  step["sim step()"] -->|"sim.events"| loop["game/present.ts"]
  loop -->|"update(sim, events, frame)"| views["views: level, actors, fx + WorldTextLayer"]
  loop -->|"handle(events)"| audio["AudioEngine"]
  loop -->|"update(sim, events)"| narr["Narrator (story)"]
  loop -->|"feedback(events)"| cam["camera shake, hit-stop, flash"]
  loop -->|"hudSync.build"| store[("zustand HUD store")]
  store -->|"subscribe"| hud["HTML HUD + overlayMachine"]
  hud -->|"HudIntents: command, flow, settings"| loop
  loop -->|"actions.commands"| step
```

### 6.3 App flow and modal overlay state machines

Two XState v5 (`xstate@5.33.5`) machines govern UI state cleanly without mixing into `src/sim`:

1. **App flow** (`src/game/flow.ts`): owns which top-level screen is shown. The simulation's
   `Run.flow` field reports death; `game/hudFrame.ts` sends `DIED` when it reads `dead`. Test mode sends
   `START` at creation so tests begin in `playing`.
2. **HUD Modal Overlay** (`src/game/hud/overlayMachine.ts`, `createOverlayController`): models
   mutually exclusive modal overlays (`none`, `inventory`, `settings`, `worldMap`, `debug`) with
   guarded toggle events (`TOGGLE_*`), `CLOSE` (Escape), and `FLOW_LEFT_PLAY`, preventing
   overlapping modal states.

```mermaid
stateDiagram-v2
  state "App Flow (src/game/flow.ts)" as AppFlow {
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
  }
  state "Modal Overlays (overlayMachine.ts)" as Overlays {
    [*] --> none
    none --> inventory: TOGGLE_INVENTORY
    none --> settings: TOGGLE_SETTINGS
    none --> worldMap: TOGGLE_WORLD_MAP
    none --> debug: TOGGLE_DEBUG
    inventory --> none: CLOSE / FLOW_LEFT_PLAY
    settings --> none: CLOSE
    worldMap --> none: CLOSE / FLOW_LEFT_PLAY
    debug --> none: CLOSE
  }
```

### 6.4 Level change, chunked terrain, and lazy adapters

```mermaid
sequenceDiagram
  participant Sim as sim/systems/flow.ts
  participant Loop as game/levelViews.ts
  participant Views as view factories (game/registry.ts)
  participant LevelView as game/view/level/index.ts
  participant Bus as engine/bus.ts
  participant Audio as AudioEngine
  Sim->>Sim: interactStep at exit: loadLevel, buildLevel(scene, levelSeed), enterLevel
  Sim-->>Loop: event level (first in sim.events)
  Loop->>Loop: fade to 1, rebuilding = true
  Loop->>Views: dispose old views (disposeMeshBvh per chunk), build new ones
  Views->>LevelView: buildFloorChunks & buildWallChunks (32x32 tiles)
  LevelView->>LevelView: buildMeshBvh(chunk.geometry) + freezeStatic + frustumCulled
  LevelView->>Bus: emit level:built
  Loop->>Audio: setScene(theme, depth, lights)
  Loop->>Loop: camera fly-by or snap, fade back to 0
```

- **Spatial `32×32` Terrain Chunks & Per-Chunk BVH**: `floorGeometry.ts` (`buildFloorChunks`) and
  `wallGeometry.ts` (`buildWallChunks`) partition macro hex grids (`CHUNK_TILES = 32`, yielding ~16
  chunks on `128×128` sectors and more on up to `320×320` grids) into bounded `BufferGeometry`
  chunks. `floorView.ts` and `wallView.ts` attach `frustumCulled = true` and `matrixAutoUpdate = false`
  per chunk mesh, and `src/game/view/level/index.ts` builds/disposes a `three-mesh-bvh` bounds tree
  for each individual chunk mesh (`buildMeshBvh` / `disposeMeshBvh`) so culling and raycasting scale
  logarithmically across large sectors.
- **Lazy Rapier & VRM Adapters**: Neither `@dimforge/rapier3d-compat` nor `@pixiv/three-vrm` is
  loaded during normal boot or level transitions. `src/engine/physics/rapier.ts` (`loadRapier`)
  dynamically imports `@dimforge/rapier3d-compat` only when `createRapierPhysics()` is invoked
  (saving the 4.3 MB WASM payload at startup), and `src/game/view/actors/vrmLoader.ts`
  (`loadVrmAvatar`) dynamically imports `@pixiv/three-vrm` on demand and remaps materials to
  WebGPU-safe `MeshStandardNodeMaterial`.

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
Presentation state lives in the zustand HUD store (`HudState`, `src/game/hud/state.ts`), the
xstate flow actor (`src/game/flow.ts`), and the xstate overlay controller
(`src/game/hud/overlayMachine.ts`); none of these are read by the simulation.

### 7.2 Level data, Sector hubs, and deterministic lore

- **Level schema**: `Level` (`src/sim/level/schema.ts`, zod `LevelSchema`, `GENERATOR_VERSION = 1`):
  `theme`, `seed`, `depth`, grid size `w` by `h` (`8` to `320`), per-cell `tiles` and `surface`
  arrays (odd-r hex grid), `rooms` with zones, `links`, `props`, `lights`, enemy `spawns`,
  `stations`, `start`, `exit`. Built by `buildLevel(scene, seed, depth)` in `src/sim/level/index.ts`;
  the seed comes from `levelSeed(seed, scene, depth, sectorsCleared)` in `src/sim/systems/flow.ts`.
  Goldens: `tests/golden/levels.json`.
- **5 Sector Outpost hubs**: `src/sim/level/hubs/` holds five fixed, hand-authored Outpost hub
  definitions (`projection_sanctuary.ts` Sector I, `hub_foundry.ts` Sector II,
  `hub_gallery.ts` Sector III, `hub_bleach.ts` Sector IV, `hub_collapse.ts`
  Sector V), indexed by `HUB_DEFS` and selected via `hubDefForDepth(depth)` (`|depth| mod 5`).
  `buildHub(seed, depth)` in `src/sim/level/hub.ts` compiles the ASCII layout, station rotations,
  palettes, floor regions, and lighting into a schema-valid `Level`.
- **Deterministic sci-fi lore**: `src/sim/lore/traceryLore.ts` (`generateSectorLore`,
  `generateItemLore`) combines `tracery-grammar` with `createRng` (`src/sim/rng.ts`) inside pure
  `src/sim/` to emit deterministic Sector Zero telemetry dispatches and hardware provenance notes.

### 7.3 Save format

`src/sim/save.ts` is the entry; the parts are in `src/sim/save/`. `write.ts` turns the simulation into a save,
`parse.ts` checks a stored one and brings old versions up to date, `restore.ts` puts it back. A new field needs one
line each in `types.ts`, `schema.ts`, `write.ts` and `restore.ts`; make it optional or give it a default, so that
older saves still load. Each Sector registers how its progress is read and restored (`liveBridges.ts`).

`SaveData` version 2 (`SAVE_VERSION`, `src/sim/save/schema.ts`): `seed`, `inventory` (items, equipped,
stims, currencies, `nextId`), `run` (kills, deaths, sectors cleared, best depth, compliance,
friction, fellFor, level, XP). Version 1 saves migrate to level 1 with 0 XP. IndexedDB keys
(`src/game/storage.ts`): `collex.save.v1` (holds format 2), `collex.settings.v1`,
`collex.story.v1` (ink state JSON).

### 7.4 Asset, story, and design pipeline

```mermaid
flowchart LR
  mood["MOOD.md (essence, palette, lighting)"] --> design["DESIGN.md (design tokens, typography, components)"]
  design -.->|"tokens for HUD, WorldTextLayer, 16 tilesets"| pub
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
| end to end | `tests/e2e/*.spec.ts` | `playwright.config.ts` | WebGL 2 with SwiftShader by default, goldens in `tests/golden/` |
| hardware combat timing | `crowd-performance.spec.ts`, `sector1Bench.spec.ts` | [hardware run](README.md#measuring-combat-performance) | Headed WebGL 2, renderer identity check, peak draw calls, frame and simulation timings |
| benchmarks | `tests/bench/*.bench.ts` | `npm run bench` | not in verify |
| level goldens | `tests/golden/levels.json` | unit tests | exact |

### 8.2 CI/CD today

[GitHub Actions](.github/workflows/ci.yml) runs on pushes to `main` and pull requests.
The verify job checks types, lint, dependency boundaries, file sizes, unit tests, the production build,
OpenSpec validation, scenario tracing and browser integration. Sharded Playwright tests
run in separate jobs. The workflow does not deploy. Agents run `npm run verify` locally.
`scripts/build-stable.sh` builds the last commit into `dist-stable/` for local play.

### 8.3 Target pipeline

The following design also includes proposed deployment, budget checks and nightly testing.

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
   `view/actors/index.ts` and passes only the new view factories to `game.hotSwapViews`.
   Audio, story and simulation stay live. Each floor drops its own views. A factory with
   retained resources, such as the actor pool, releases them on replacement or session
   shutdown. Failed builds discard completed views and dispose late arrivals. The per-system `create/serialize/hydrate` contract in the
   `hot-swap-modules` skill is not implemented.

## 10. Gaps between the code and these rules

Ordered by value. Numbers match the comments in the test's allowlist. Each group has a bead,
named at the end of its item.

1. **Rendering writes game state. Closed (bead `Collex-14c`).** God mode and the Debug &
   Sandbox Console actions are now `Command` variants (`DebugCommand`, `god_mode` in
   `src/sim/actions.ts`). `src/game/game.ts` only queues them; `step()` applies them through
   `src/sim/debugSandbox.ts` (`applyDebugCommand`, `godStep`), and `hurtPlayer` never kills while
   god mode is on. A recorded command list replays exactly (`tests/unit/sim/debugCommands.test.ts`).
   The number stays so the other gap numbers keep matching the allowlist comments.
2. **`src/sim` is one big folder cycle.** Leaf modules (`rng.ts`, `hex.ts`, `curves.ts`,
   `events.ts`, `actions.ts`, `usage.ts`, `traits.ts`) share the root folder with the orchestrators
   (`step.ts`, `create.ts`, `save.ts`), so every sub-folder imports the root and the root imports
   every sub-folder. Real two-folder cycle: `sim/level/placement.ts` imports `sim/enemies`, while
   `sim/enemies/ecology.ts` and `sim/enemies/tilesets.ts` import `sim/level/schema.ts` and
   `sim/level/tuning.ts`. Fix: move leaf modules to `src/core/` / `src/sim/core/`; pass the ecology
   into placement as data, or move `SectorTheme` to the schema. Bead `Collex-1mh`.
3. **Library adapters.** The source import scan and dependency-cruiser share the permitted
   paths in `engineering/policies/library-adapters.json`. A trailing slash grants a directory.
   An empty list blocks all imports, including unresolved imports of Anime.js. Library Lab uses the engine adapters and the narrow D3 exports.
   The game loads the Ink sample on demand. It reads a separate story instance so running the
   sample cannot change a character's visit counts.
4. **Game layer boundaries.** The view reads label and feedback contracts without importing
   the HUD. The HUD reads visit counts from the active narrator via a per-game callback.
   Station greetings use `src/game/contracts/greetings.ts`. The architecture checks reject
   direct view-to-HUD and HUD-to-story imports. HUD consumers of view metadata, including
   the world atlas and debug atlas, still read `game/view/level/tilesets.ts` (Collex-4y4).
5. **Deep imports and folders without an entry.** 146 imports in `npm run arch:report` bypass an
   `index.ts`: primarily `sim/level/schema.ts` and `sim/items/types.ts` (both acceptable as declared
   contract files once rule 1 says so), plus `hud/state.ts`, `sim/items/*` into `hud/character/*`,
   `engine/audio/api.ts`, `hud/introLoader.ts`, `engine/statsOverlay.ts`, `hud/strings.ts`,
   `hud/minimap/data.ts`, `story/narrator.ts`, `engine/audio/musicPlayer.ts`,
   `sim/level/rotAdapter.ts`, and `sim/level/tuning.ts`.
   Folders with no `index.ts` at all: `sim/ai`, `sim/enemies`, `sim/lore`, `sim/systems`,
   `engine/assets`, `engine/fx`, `engine/materials`, `engine/navigation`, `engine/physics`.
   Fix: add entries, re-export, then extend the test with a deep-import rule. Bead `Collex-ryi`.
6. **Files over 400 lines** (section 4.1 lists 21). Proposed splits: `engine/audio/sounds.ts` by
   sound family; `engine/audio/layers.ts` into layer data and mixer; `engine/audio/engine.ts` into
   context/bus, event-to-sound mapping, listener update; `sim/level/generate.ts` into macro layout,
   rooms, elevation/moisture fields, decoration; `game/view/actors/index.ts`, `hero-rig.ts`, `heroMesh.ts`,
   and `hero-geo.ts` into rig geometry, materials, pool, and sync; `game/view/level/tilesets.ts`
   into data and lookups; `sim/level/placement.ts` into roster and position choice;
   `sim/systems/enemies.ts`, `player.ts`, and `combat.ts` per state/phase; `game/story/index.ts`
   into runtime and tag handling; `hud/minimap/overlay.ts` into state/fog and canvas renderer;
   `sim/tuning.ts` per system. Bead `Collex-uoy`.
7. **Dead or partial wiring.** `engine/bus.ts` declares `combat:burst` (one listener in
   `game/game.ts`, no emitter: `game/game/present.ts` calls `burst` directly).
   `game/view/actors/vrmLoader.ts` has no runtime caller (`adapter-only`). `engine/physics/rapier.ts`
   is now properly lazy-loaded on demand (no longer stepped unused at boot), though live gameplay
   still uses hex grid collision rather than Rapier queries. `three-pathfinding` builds a navmesh in
   `game/view/level/index.ts` that is not yet queried by click-to-move or AI. `overlayMachine.ts`
   is implemented and unit-tested, awaiting final integration into `src/game/hud/index.ts`.
   `src/engine/libraryRegistry.ts` does not yet list `tracery-grammar`. Bead `Collex-dq2`.
8. **No CI.** Nothing runs `npm run verify` or the boundary test on a push (section 8.2). Bead `Collex-wwz`.

## 11. Target Domain Folder Structure & Evolution Roadmap

As Collex scales across all five Sector Zero sectors, four narrative acts, deterministic lore,
quest tracking, and data-driven content, the current three-layer split (`sim/`, `engine/`, `game/`)
naturally evolves into domain-oriented packages paired with externalized data and canonical specs.

### 11.1 Target layout

```text
src/
├── core/
│   ├── events/         # typed SimEvent & presentation bus contracts
│   ├── schemas/        # Zod schemas (Level, SaveData, Item, Quest, Dialogue) + shared types
│   └── persistence/    # versioned SaveData migration, IndexedDB storage adapter
├── world/
│   ├── generation/     # hex sector layouts, rot-js caves, placement, hubs
│   ├── maps/           # hand-authored Sector Outpost hubs & static anchor layouts
│   ├── importers/      # validated level/map loaders & schema deserializers
│   └── navigation/     # pure-sim flow fields + three-pathfinding navmesh adapter
├── characters/
│   ├── generation/     # procedural packs, elites, boss assemblies, tracery dossiers
│   ├── archetypes/     # species ecology, enemy rosters, K-04 loadout presets
│   ├── behaviour/      # Sutra tactical rules, Yuka steering, combat state machines
│   └── appearance/     # actor materials, rig specs, ornamental attachments, lazy VRM adapter
├── narrative/
│   ├── ink/            # inkjs runtime wrapper & compiled story state management
│   ├── adapters/       # Tracery grammar lore generators + narrative-to-sim event bridges
│   └── dialogue/       # conversation view-model, barks, Sector Zero terminal dispatches
├── quests/
│   ├── definitions/    # deterministic contract/bounty & sector progression specs
│   ├── machines/       # XState v5 quest & objective state machines
│   ├── objectives/     # pure-sim counters, triggers, sector-clearance evaluators
│   └── rewards/        # scrip, tape, redactions & deterministic drop tables
└── rendering/
    ├── terrain/        # 32x32 chunked floor/wall geometry, per-chunk BVH, PBR tilesets, paint
    ├── characters/     # hero/enemy rigs, weapons, animation blending, afterimages
    └── environments/   # lighting, shadows, Takram atmosphere, weather, fixtures, WorldTextLayer

content/
├── maps/               # hand-authored Outpost hub & anchor data (JSON/ASCII)
├── characters/         # archetype & ecology tables
├── dialogues/          # narrative ink sources & Tracery lore grammars
├── quests/             # quest & contract definitions
└── prefabs/            # prop, station & landmark descriptors

openspec/
└── specs/
    ├── world-generation/
    ├── npc-generation/
    ├── quest-system/
    ├── dialogue-system/
    └── persistence/
```

### 11.2 Harmonizing domain folders with Collex's strict pure-sim boundary

Moving from layer-first folders (`src/sim/`, `src/engine/`, `src/game/`) to domain-first folders
(`world/`, `characters/`, `narrative/`, `quests/`, `core/`, `rendering/`) **must preserve Collex's
non-negotiable pure-simulation invariant**: deterministic fixed-step simulation and procedural
generation never import `three`, the DOM, WebAudio, IndexedDB, `Math.random()`, `Date.now()`, or
`performance.now()`.

To keep that boundary enforceable by `tests/unit/architecture/boundaries.test.ts` and
`tests/unit/sim-purity.test.ts`:

1. **Pure headless sub-modules vs. presentation/browser adapters inside each domain:**
   - **Pure-sim & pure-data (headless, deterministic):** `src/core/{events,schemas}`,
     `src/world/{generation,maps}`, `src/characters/{generation,archetypes,behaviour}`,
     `src/narrative/adapters` (Tracery/pure triggers), and
     `src/quests/{definitions,objectives,rewards}` (plus headless XState quest logic if kept
     wall-clock-free and seeded). None of these may import `three`, DOM APIs, or browser-only
     libraries.
   - **Browser / Renderer / IO side:** `src/rendering/**` (`three/webgpu`, `three/tsl`, BVH,
     `WorldTextLayer`), `src/core/persistence` (`idb-keyval`), `src/world/navigation`
     (`three-pathfinding` zone queries alongside pure-sim flow fields),
     `src/characters/appearance` (meshes, rigs, lazy VRM), and `src/narrative/{ink,dialogue}`
     (DOM HUD panels & `inkjs` runtime).
2. **Explicit barrel & purity enforcement:** Each domain exposes narrow pure entry points (for
   example `sim.ts` or `domain/*/sim/`) distinct from its view/adapter entry (`view.ts` or
   `src/rendering/`). `boundaries.test.ts` checks a declared purity list (matching today's `src/sim`
   rules) so any accidental import of `three` or DOM globals into a pure domain module fails CI/verify
   immediately.
3. **Unidirectional data flow unchanged:** `step(world, actions, 1/60)` continues to read only
   pure domain state and `Command`s, emitting `SimEvent`s; `src/rendering/**`, HUD, audio, and
   `narrative/dialogue` stay read-only observers.

### 11.3 Evolution roadmap

| Phase | Goal | Concrete steps |
|---|---|---|
| **1. Break cycles & standardize contracts** | Clear gaps 2, 4, 5 without breaking imports (gap 1 is closed) | Extract `rng`, `hex`, `curves`, `events`, `actions`, `schemas` into `src/core/`; move `tilesets` data out of `game/view/` so `hud/` stops importing `view/`. |
| **2. Canonicalize OpenSpec specs** | Establish `openspec/specs/` truth from shipped changes | Archive completed `openspec/changes/*` into `openspec/specs/{world-generation,npc-generation,quest-system,dialogue-system,persistence}` as each feature stabilizes (`openspec-archive-change`). |
| **3. Wire pending Build 138 bridges** | Eliminate partial/dead wiring (gap 7) | Wire `overlayMachine.ts` as the single modal controller in `src/game/hud/index.ts`; surface `traceryLore.ts` dispatches in Sector Zero terminals & item tooltips; connect `three-pathfinding` queries to click-to-move/macro navigation. |
| **4. Split domain modules & externalize `content/`** | Adopt the target domain layout cleanly | Group `sim/level` -> `world/`, `sim/enemies` + `sim/ai` + `view/actors` -> `characters/`, `game/story` + `sim/lore` -> `narrative/`, and `view/level` + `view/fx` -> `rendering/`, moving JSON/ink/hub definitions into `content/` validated by `src/core/schemas/`. |

## 12. How to keep this file current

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
- Adding a library: add its adapter, its row in section 5, its permitted paths in
  `engineering/policies/library-adapters.json` and its entry in `src/engine/libraryRegistry.ts`.
- Update the commit id and file/line totals at the top whenever the generated sections are
  refreshed.

## 13. Where skills and AGENTS.md disagree with the code

| Document | Says | Code |
|---|---|---|
| skill `hot-swap-modules` | systems are `create(ctx)` modules with `serialize`/`hydrate`, swapped through `registry.replace` | not built; `src/game/boot.ts` rebuilds all views through `game.hotSwapViews`; sim systems are plain functions in a fixed order in `src/sim/step.ts` |
| skill `game-systems` | nanoevents carries one-shot events between systems | systems emit into `sim.events` (`src/sim/events.ts`); the bus carries only `level:built` and debug/stats messages |
| skill `verify-game` | test hooks are absent from production builds | `src/game/boot.ts` exposes them with `?test=1` in any build; e2e relies on it |
| `AGENTS.md`, Architecture in brief | hook list without `probe()` | `GameHooks.probe()` exists (`src/game/hooks.ts`) |
| `AGENTS.md`, Default picks | navigation with `recast-navigation`, physics with Rapier | the simulation moves on its own flow field (`src/sim/nav.ts`) and hex collision; the `three-pathfinding` navmesh is built without live callers, and `rapier.ts` is lazy-loaded only on explicit debug demand |
| `AGENTS.md` rule 6 | free and open source packages only | `gsap` (GSAP Standard licence) is installed and used (bead `Collex-reg`), alongside AGPL-3.0 `@yantra-core/sutra` |
| `AGENTS.md` rule 12 | branch and pull request | the owner works on `main` (bead `Collex-jv3`) |

## 14. System & Execution Relationship Maps

### 14.1 Super-Quick Execution & Smooth Professional Movement Pipeline

How a single player input achieves sub-2-frame responsiveness, zero-snag locomotion, and 60–120 FPS frame stability:

```mermaid
flowchart LR
  subgraph Input["1. Zero-Thrash Input (src/engine/input.ts)"]
    KBD["WASD / 1-4 / Space / Gamepad"]
    PTR["Pointer (ResizeObserver cached bounds)"]
    BUF["8-Step Action Buffer (dodge, attack, skill)"]
    KBD --> BUF
    PTR --> BUF
  end

  subgraph Sim["2. Deterministic 1/60s Sim (src/sim/step.ts, < 4 ms)"]
    ACC["Asymmetric Accel & Dry Zero-Overshoot Stop"]
    SLIDE["Tangential Wall Slide & Hex-Corner Glide"]
    TRAC["Surface / Paint / Ferrofluid Traction"]
    CANCEL["Dodge Attack-Cancel & I-Frames"]
    NAV["String-Pulled Click-to-Move (0-frame WASD override)"]
    BUF --> ACC --> SLIDE --> TRAC --> CANCEL
    NAV --> ACC
  end

  subgraph Interp["3. Sub-Pixel Render Sync (src/game/view/actors/)"]
    LERP["alpha = acc / STEP: lerp(PrevPos, Pos)"]
    SLERP["Shortest-Arc Facing + Damped Turn-Bank Lean"]
    CAM["Critically Damped Spring Camera (0.08-0.2s)"]
    GHOST["Deterministic Dodge Afterimages (mid+ TSL)"]
    CANCEL --> LERP --> SLERP --> CAM
    CANCEL --> GHOST
  end

  subgraph GPU["4. 60 FPS Render & HUD (src/engine/look.ts, src/game/hud/)"]
    INST["InstancedMesh Batches (<= 300 draw calls, mid tier)"]
    POOL["Pooled Particles, FlashLights & WorldText"]
    HUD["Signature-Memoized D3 / GSAP HUD (0 layout thrash)"]
    CAM --> INST --> POOL --> HUD
  end
```

### 14.2 Act I Hub (`Outpost-04`) & Sector 01 Core Gameplay Loop

```mermaid
flowchart TD
  subgraph Hub["Outpost-04: Projection Sanctuary (Act I Hub)"]
    ROT["Central Rotunda + Sector 01 Tactical Hologram"]
    TRIAD["Living NPC Triad (Pell, Solis, Kroll + Crew Routines)"]
    PROV["Ballistics Proving Bay (Dummies + Live DPS Telemetry)"]
    CAL["Ailment & Skill Calibration Pads + Movement Course"]
    STASH["Multi-Tab Stash + Loadout Presets + Quick-Prep"]
    BOUNTY["Sector 01 Bounty Board & Threat Dossier"]
    RACK["Physical Weapon Rack & 3D Rig Inspection Pad"]
    WALL["Telemetry & Trophy Wall + Reactive Staging Cues"]
    AUDIO["Spatial Hub Soundscape (Rain, Hum, Flicker Sync)"]
  end

  subgraph Sector["Sector 01: Corroded Noir (5-Wing Progression)"]
    W1["Wings 1-4: Common Packs, Rares & Affixes"]
    HAZ["Coolant Pools, Destructible Cover & Call-Boxes"]
    BOSS["Wing 5: Capstone Boss (3 Phases + Stagger)"]
    LOOT["Progressive Rarity Drops (Tier 1-3 + Skill Items)"]
  end

  ROT --> TRIAD & PROV & CAL & STASH & BOUNTY & RACK
  BOUNTY -->|"Deploy via Warp Gate"| W1
  W1 --> HAZ --> BOSS --> LOOT
  LOOT -->|"Extraction (keep haul + advance state)"| WALL
  LOOT -->|"Death (scrip penalty + countermeasure stock)"| TRIAD
  WALL --> BOUNTY
  STASH --> RACK
```

### 14.3 Combat, Skills, Ailments & Survival Passives Data Flow

```mermaid
flowchart LR
  ITEMS["Equipped Gear & Rig Sockets (src/sim/items/)"]
  SKILLS["1-2-3-4 Item-Granted Active Skills (sim/systems/skills.ts)"]
  PASSIVES["8 Survival Passives (sim/systems/survivalPassives.ts)"]
  AIL["Player & Enemy Ailments: Burn/Poison/Shock (sim/systems/ailments.ts)"]
  EVENTS["Typed SimEvent Queue (src/sim/events.ts)"]

  GLOW["Dynamic Player Light & TSL Emissive Glow (view/actors/playerGlow.ts)"]
  VFX["Pooled Quarks VFX & Troika WorldText (view/fx/)"]
  SFX["Pure Foley Audio & Flicker Cues (engine/audio/)"]
  UI["Unified OverlayMachine + 3-Col Sheet + Skill Bar (game/hud/)"]

  ITEMS -->|"grants"| SKILLS
  ITEMS -->|"unlocks"| PASSIVES
  SKILLS -->|"applies/counters"| AIL
  PASSIVES -->|"mitigates/procs"| AIL
  SKILLS & PASSIVES & AIL --> EVENTS
  EVENTS -.->|"read-only"| GLOW & VFX & SFX & UI
```

### 14.4 Engineering Governance & Agentic Workflow Ownership

```mermaid
flowchart LR
  OWNER(["Owner (GAME.md, MOOD.md, DESIGN.md)"])
  OS["OpenSpec (openspec/changes/ & specs/)"]
  BRIDGE["spec-beads-bridge.ts (Sequential Auto-Decompose)"]
  BD["Beads + Dolt (.beads/)"]
  AGENTS["Parallel Workers (Disjoint Paths, Scoped Checks)"]
  LEAD["Lead Coordinator (Integration, Policy, Verify)"]
  GATES["depcruise + Vitest + Playwright + OPA + spec:trace"]

  OWNER --> OS
  OS --> BRIDGE --> BD
  BD -->|"bd ready --json"| LEAD
  LEAD -->|"disjoint contracts"| AGENTS
  AGENTS -->|"verified diffs"| LEAD
  LEAD --> GATES -->|"pass"| BD
```

---

## 15. Five-Sector Lazy-Loading & GPU Memory Governance

To support all **5 Sectors** (5 Hub variants + 15 Zone tilesets + 1 Finale stage = 21 tileset configs, 73+ PBR surface sets, 472+ assets) within `GAME.md`'s hard GPU memory budgets (`low`: **256 MB**, `mid`: **512 MB**, `high`: **1 GB**) and download limits (boot `< 5 MB`, each further level `< 25 MB`), Collex separates **Resident Core** from **Lazy-Loaded Sector Bundles** and enforces **Sector-Scoped GPU Eviction**.

### 15.1 Residency & Lazy-Loading Architecture

```mermaid
flowchart TB
  BOOT["Resident Core ('core' scope)<br/>K-04 rig, shared weapons, HUD, sim loop,<br/>concrete_wall + rust PBR, registry metadata"]
  REG["Sector Registry<br/>src/engine/sectors/registry.ts<br/>(zero eager Act II-V imports)"]

  subgraph LAZY["Dynamic import() Code-Split Sector Chunks"]
    I1["sector1.ts<br/>Outpost-04 + 3 Zones"]
    I2["sector2.ts<br/>Foundry Hub + 3 Zones + Hazards"]
    I3["sector3.ts<br/>Gallery Hub + 3 Zones"]
    I4["sector4.ts<br/>Bleach Hub + 3 Zones"]
    I5["sector5.ts<br/>Collapse Hub + 3 Zones + Finale"]
  end

  MEM["GPU Asset Residency Tracker<br/>src/engine/assets/memoryBudget.ts<br/>+ src/engine/assets/loader.ts"]
  GPU["WebGPU / WebGL2 VRAM<br/>Bounded: Core + 1 Active Sector<br/>(~85-140 MB peak)"]

  BOOT --> REG
  REG -->|"dynamic import()"| I1 & I2 & I3 & I4 & I5
  I1 & I2 & I3 & I4 & I5 -->|"setActiveAssetScope(sector-k)"| MEM
  MEM -->|"evictInactiveSectorAssets() -> .dispose()"| GPU
```

### 15.2 Measured Memory Footprint & Eviction Policy

| Category | On-Disk (`public/assets` / `dist`) | Uncompressed Runtime / VRAM Risk | Policy |
|---|---|---|---|
| **PBR Surface Sets (`textures/`)** | 50 MB (73 sets, WebP) | ~16.8 MB VRAM/set (3× 1024² RGBA8 + mipmaps) → **~1.17 GB** if all retained | Tag by active Sector scope; evict & `.dispose()` inactive Sector textures on transition or at 80% tier budget |
| **Prop GLBs (`props/`)** | 22 MB | Geometry + embedded textures accumulate in `propCache` | Scope-tagged in `loader.ts`; `.dispose()` geometry & textures on Sector switch |
| **Characters / Enemies / Bosses** | 10.8 MB (`characters`, `enemies`, `bosses`) | Skinned rigs + clips | K-04 + base anims pinned `'core'`; Sector-specific bosses/variants evicted on switch |
| **JS Bundles (`dist/assets/`)** | `index` 2.1 MB, `rapier` 4.1 MB (async), Act II–V rosters ~256 KB | Eager imports bloat boot chunk | `src/engine/sectors/sector1..5.ts` dynamically imported via `createSectorLoader()` so Vite splits 5 async chunks |
| **Peak Active Residency** | `< 5 MB` boot / `< 25 MB` per level | **~85–140 MB VRAM** (Core + 1 Hub + 1 Active Zone) | Fits comfortably inside `low` (256 MB), `mid` (512 MB), and `high` (1 GB) tiers |
