# ARCHITECTURE

Collex’s module boundaries, runtime data flow and release checks. The source inventory
covers `52b1aa994` (plus the 1 January 2027 audit fixes) on 1 January 2027. The
`npm run arch:report` command counts 2,146 TypeScript files and 261,005 physical lines
in `src/` (baseline prior to audit fixes: 260,966 lines; 93 CSS files / 8,726 lines).

## 1. Purpose and how to read this file

Read it after `AGENTS.md` and before changing how modules connect. Sections 2 to 8 describe what
is built and how it is verified; section 9 lists the rules a new module must follow; section 10
lists where the code breaks those rules today; section 11 lays out the target domain folder
structure and evolution roadmap; section 12 says how to keep this file true; section 13 lists
repository conventions and runtime details.

| Document | Holds | Wins when it disagrees with this file? |
|---|---|---|
| `AGENTS.md` | binding rules for every agent | yes |
| `MOOD.md` -> `DESIGN.md` | upstream aesthetic essence, colour/typography/motion tokens, 3D art direction | yes, for visual design tokens |
| `openspec/` | what the game should do (behaviour) | yes, for behaviour |
| Beads (`npx bd`) | open work and project memory | yes, for work |
| `AGENT_HANDOFF.md` | state of the checkout, in-flight work, decisions | yes, for current state |
| `LORE.md` | the whole story as the game tells it, and how it is revealed | yes, for story facts; the ink files win over it |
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
  repo -->|"push to main"| checks["GitHub Actions CI"]
  repo -.->|"deployment is separate"| host
```

The game is a static web app with local saves (`GAME.md`). Everything it needs at run time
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
adapters report calls through `src/sim/core/usage.ts`, which exports only `markUsed`.
The source scan and dependency graph reject direct simulation imports of the
diagnostic store. No world reference enters the session counters.

The arrows below point from importer to imported layer. Labels count imports,
including type-only edges. Engine and simulation communicate through shared contracts.
The dependency checker reports no layer violations on the measured revision.

```mermaid
flowchart LR
  engine -->|27| shared
  game -->|4| __
  game -->|7| build_ts
  game -->|347| engine
  game -->|41| shared
  game -->|1110| sim
  sim -->|70| shared
```

| Layer | Responsibility | Other source layers it imports | Files | Lines |
|---|---|---|---:|---:|
| `src/game` | Boot, orchestration, views, HUD and story | engine, sim, shared, build.ts | 1,199 | 144,796 |
| `src/sim` | Deterministic ECS world and level generation | shared | 741 | 90,287 |
| `src/engine` | Rendering, input, audio, assets and motion | shared | 188 | 24,619 |
| `src/shared` | Vocabulary, protocols and session diagnostics | none | 12 | 1,175 |
| `src/build.ts` | Build identity | none | 1 | 6 |
| `src/types` | Ambient declarations | none | 5 | 122 |

## 4. Module catalogue (as built)

The report groups files by their first two path components under `src/`. A root
row counts only files outside the listed subfolders. Entry identifies an `index.ts`
in that folder. Named entry files also exist, including `sim/step.ts`,
`sim/systems/trapsAndDestructibles.ts` and `game/boot.ts`.

| Folder | Files | Lines | Entry |
|---|---:|---:|---|
| `src/build.ts` | 1 | 6 | - |
| `src/engine` | 50 | 6377 | - |
| `src/engine/assets` | 15 | 1590 | `src/engine/assets/index.ts` |
| `src/engine/audio` | 109 | 14809 | `src/engine/audio/index.ts` |
| `src/engine/debug` | 1 | 40 | - |
| `src/engine/fx` | 1 | 164 | `src/engine/fx/index.ts` |
| `src/engine/materials` | 8 | 1359 | `src/engine/materials/index.ts` |
| `src/engine/physics` | 2 | 44 | `src/engine/physics/index.ts` |
| `src/engine/sectors` | 2 | 236 | - |
| `src/game` | 18 | 1750 | - |
| `src/game/boot` | 11 | 671 | `src/game/boot/index.ts` |
| `src/game/contracts` | 113 | 8492 | `src/game/contracts/index.ts` |
| `src/game/finale` | 1 | 144 | `src/game/finale/index.ts` |
| `src/game/game` | 112 | 10807 | `src/game/game/index.ts` |
| `src/game/hud` | 306 | 40038 | `src/game/hud/index.ts` |
| `src/game/hudSync` | 36 | 3448 | `src/game/hudSync/index.ts` |
| `src/game/overlays` | 20 | 2872 | - |
| `src/game/sectors` | 7 | 469 | - |
| `src/game/storage` | 9 | 1001 | `src/game/storage/index.ts` |
| `src/game/story` | 9 | 1603 | `src/game/story/index.ts` |
| `src/game/view` | 549 | 71711 | - |
| `src/game/worldUi` | 8 | 1790 | `src/game/worldUi/index.ts` |
| `src/shared` | 12 | 1175 | `src/shared/index.ts` |
| `src/sim` | 24 | 2814 | - |
| `src/sim/ai` | 12 | 1187 | `src/sim/ai/index.ts` |
| `src/sim/autoplayBot` | 24 | 2024 | `src/sim/autoplayBot/index.ts` |
| `src/sim/content` | 4 | 724 | - |
| `src/sim/core` | 9 | 475 | `src/sim/core/index.ts` |
| `src/sim/economy` | 32 | 3808 | `src/sim/economy/index.ts` |
| `src/sim/enemies` | 74 | 11128 | `src/sim/enemies/index.ts` |
| `src/sim/items` | 43 | 4986 | `src/sim/items/index.ts` |
| `src/sim/level` | 57 | 7643 | `src/sim/level/index.ts` |
| `src/sim/lore` | 1 | 90 | - |
| `src/sim/math` | 3 | 62 | - |
| `src/sim/npc` | 18 | 2393 | - |
| `src/sim/save` | 13 | 1611 | - |
| `src/sim/sectors` | 7 | 1452 | `src/sim/sectors/index.ts` |
| `src/sim/spatial` | 1 | 203 | - |
| `src/sim/systems` | 395 | 46911 | `src/sim/systems/index.ts` |
| `src/sim/tuning` | 7 | 644 | `src/sim/tuning/index.ts` |
| `src/sim/world` | 17 | 2132 | - |
| `src/types` | 5 | 122 | - |

### 4.1 Folder dependencies

The report finds one cycle when it groups imports by folder (moving `reviewsEntrance.ts`
to `src/shared/tilesets.ts` closed the former `game`, `game/contracts`, `game/view` cycle).
Files in one folder can import different files in another without a circular file dependency.
Dependency-cruiser checks the individual module graph separately and reports 0 file cycles.

- `engine`, `engine/assets`

There are 0 imports past a folder index; contract files (section 9) do not count.
The full list and all edges are available from `npm run arch:report`.
The report identifies 81 TypeScript files above 400 lines. These are the ten largest.

| File | Lines |
|---|---:|
| `src/game/hud/index.ts` | 500 |
| `src/game/story/narrator.ts` | 500 |
| `src/game/view/level/stations/landmarkAnchor.ts` | 500 |
| `src/game/contracts/rosterStorage.ts` | 499 |
| `src/game/story/index.ts` | 499 |
| `src/sim/observations.ts` | 499 |
| `src/game/hud/debug/stressBenchTab.ts` | 498 |
| `src/game/view/actors/actorSync.ts` | 498 |
| `src/sim/systems/player.ts` | 498 |
| `src/sim/world/nav.ts` | 498 |

The [size check](scripts/file-size-check.ts) covers TypeScript, TSX and CSS.
All 2,239 checked files (2,146 TS + 93 CSS) are within 500 lines, with 0 files
carrying a stored limit above 500 lines.

## 5. Third-party libraries and their adapters

The [adapter policy](engineering/policies/library-adapters.json) lists approved
files and directories. The dependency checker validates resolved modules and the
source scan validates import specifiers. Renderer imports use `three/webgpu`,
`three/tsl` or `three/addons/*`. Anime.js has no permitted imports. The game uses
GSAP under the project’s documented licence exception.

These versions and licence identifiers come from the installed package manifests.
Use `npm run arch:report` for current callers and `src/engine/libraryRegistry.ts`
for runtime diagnostics.

| Package | Version | Licence | Permitted adapter paths |
|---|---|---|---|
| `@fontsource-variable/bodoni-moda` | 6.0.2 | OFL-1.1 | `src/game/hud/fonts.css` |
| `@fontsource/ibm-plex-mono` | 6.0.2 | OFL-1.1 | `src/game/hud/fonts.css` |
| `@fontsource/inter` | 6.0.3 | OFL-1.1 | `src/game/hud/fonts.css` |
| `@fontsource/noto-sans` | 6.0.2 | OFL-1.1 | `src/game/hud/fonts.css` |
| `@homie-rocks/scatter` | 0.1.0 | Apache-2.0 | `src/sim/level/scatterAdapter.ts` |
| `@yantra-core/sutra` | 1.8.0 | AGPL-3.0 | `src/sim/ai/sutraRules.ts`, `src/sim/npc/` |
| `camera-controls` | 3.1.2 | MIT | `src/engine/cameraRig.ts` |
| `d3-force` | 3.0.1 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `d3-interpolate` | 3.0.2 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `d3-scale` | 4.0.3 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `d3-selection` | 3.0.1 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `d3-shape` | 3.2.1 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `d3-zoom` | 3.0.1 | ISC | `src/game/hud/character/d3Adapter.ts`, `src/game/hud/debug/d3Graph.ts` |
| `flatbush` | 4.10.0 | ISC | `src/sim/spatial/flatbushIndex.ts` |
| `gsap` | 3.15.1 | Standard 'no charge' license: https://gsap.com/standard-license. | `src/engine/gsapUi.ts`, `src/engine/gsapThree.ts`, `src/engine/motion.ts` |
| `idb-keyval` | 6.3.0 | Apache-2.0 | `src/game/storage.ts` |
| `inkjs` | 2.4.1 | MIT | `src/game/story/index.ts` |
| `koota` | 0.6.6 | ISC | Core library within layer rules |
| `nanoevents` | 10.0.0 | MIT | `src/engine/bus.ts` |
| `pure-rand` | 8.4.2 | MIT | `src/sim/core/rng.ts` |
| `rot-js` | 2.2.1 | BSD-3-Clause | `src/sim/level/rotAdapter.ts` |
| `simplex-noise` | 4.0.3 | MIT | `src/sim/level/generate.ts` |
| `stats-gl` | 4.2.3 | MIT | `src/engine/statsOverlay.ts` |
| `three` | 0.188.0 | MIT | See the WebGPU paths in the adapter policy and the entry rules below |
| `three-mesh-bvh` | 0.10.1 | MIT | `src/engine/physics/bvh.ts` |
| `three.quarks` | 0.18.0 | MIT | `src/game/view/fx/quarks.ts` |
| `tone` | 15.1.22 | MIT | `src/engine/audio/boot.ts` |
| `tracery-grammar` | 2.8.4 | ISC | `src/sim/lore/traceryLore.ts`, `src/sim/npc/` |
| `tsl-textures` | 3.0.6 | MIT | `src/engine/materials/tslTextures.ts` |
| `xstate` | 5.33.5 | MIT | `src/game/flow.ts`, `src/game/hud/overlayMachine.ts` |
| `yuka` | 0.7.8 | MIT | `src/sim/ai/yukaAgent.ts`, `src/sim/npc/` |
| `zod` | 4.6.7 | MIT | Core library within layer rules |
| `zustand` | 5.1.1 | MIT | `src/game/hud/index.ts` |
| `zzfx` | 1.4.0 | MIT | `src/engine/audio/boot.ts` |

## 6. Runtime communication

### 6.1 Frame flow

The [command dispatcher](src/sim/commands.ts) drains the input batch in order.
A batch processed while dead accepts only respawn among gameplay commands, even
after respawn restores play. Debug commands remain available in every state.

The [fixed step](src/sim/step.ts) calls optional [simulation phases](src/sim/world/phases.ts)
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
  participant Sim as Local session (contracts/simTransport.ts)
  participant Views as game/view modules
  participant Audio as engine/audio
  participant Store as HUD store (zustand)
  participant Pipe as engine/look.ts pipeline
  RAF->>Loop: now
  Loop->>Input: readInput: held, pressed, pointer, gamepad
  Input-->>Loop: Actions (move, aim, attack, dodge, interact) plus queued Commands
  loop while accumulator >= 1/60 s, at most 3 steps
    Loop->>Sim: stepFrame(actions)
    Sim-->>Loop: ordered copy of tick events
  end
  Loop->>Views: update within one observation frame
  Loop->>Audio: handle(events), update(listener, mix)
  Loop->>Store: setState(patch from hudSync.build)
  Loop->>Pipe: render()
```

[The local session](src/game/contracts/simTransport.ts) is shared per world. Gameplay, review
and test steps use the same fixed clock. A tick consumes the pending command queue before
the current actions. A paused hub can submit a storage or chassis transaction and receive
its sequence number and success flag immediately, without advancing combat. Player controls
filter privileged commands. Story and review code submit trusted actions separately.

[Observation frames](src/sim/observations.ts) project ECS state once for synchronous presentation.
The scope ends even when a view throws. Outside it, controls can query current values after
travel or a paused transaction. Each world snapshot subscriber tracks removals independently
using packed entity IDs. [Shared types](src/shared/observations.ts) describe the serializable
data. The local view layer still receives the simulation handle for level metadata and queries.

Debug console actions and god mode travel the same way: queued as `Command`s, applied inside
`step()`; `present()` no longer writes god-mode health or energy.

`alpha = accumulator / STEP` interpolates `PrevPosition` and `Position` for rendering. In test
mode (`?test=1`) the loop is not started; `window.__game.step(n)` and `frame()` drive it.

### 6.2 How simulation events reach views, audio, story, WorldTextLayer and HUD

There is no publish-subscribe between simulation and presentation. `step()` clears and fills
`sim.events` (`src/sim/world/events.ts`, type `SimEvent`); `game/simSteps.ts` keeps them and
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
- Ground movement, line of sight and pathfinding use the simulation’s own grid.
  The current package manifest includes neither a Rapier runtime nor a VRM loader.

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

World traits (`src/sim/world/traits.ts`): `Clock` (seed, tick), `Run` (scene, depth, flow, ratings,
counters, level, XP), `Inventory`, `VendorStock`, `PaintGrid`. Entity traits: `Position`,
`PrevPosition`, `Facing`, `Velocity`, `Body`, `Health`, `IsPlayer`, `Player`, `Enemy`, `Tactic`,
`Corpse`, `Projectile`, `Drop`, `PropEntity`, `Decoy`. Beside the world, `Sim`
(`src/sim/world/sim.ts`) holds the static `level`, the flow-field `nav` grid and the step's `events`.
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
  `generateItemLore`) combines `tracery-grammar` with `createRng` (`src/sim/core/rng.ts`) inside pure
  `src/sim/` to emit deterministic Sector Zero telemetry dispatches and hardware provenance notes.

[The sector catalog](src/shared/sectorCatalog.ts) owns the built-in hub and zone IDs.
[Registered sector modules](src/sim/content/registry.ts) pair these identities with their
[travel operations](src/sim/content/sectorTravel.ts). The common dispatcher consults the
registered owner for deployment, extraction and checkpoints. The prologue has separate rules.
A sixth playable sector exists only in the registration test.

### 7.3 Save format

[Sector record conversion](src/sim/save/sectorRecords.ts) normalizes named fields before
module restore. Explicit legacy fields win over duplicates in the map, with `sectorProgress`
taking priority over `sector1Progress`. Unknown progress and transient records are copied
per world and preserved on write. The first three sectors retain their legacy save fields.

`src/sim/save.ts` is the entry; the parts are in `src/sim/save/`. `write.ts` turns the simulation into a save,
`parse.ts` checks a stored one and brings old versions up to date, `restore.ts` puts it back. A new field needs one
line each in `types.ts`, `schema.ts`, `write.ts` and `restore.ts`; make it optional or give it a default, so that
older saves still load. Each Sector registers how its progress is read and restored (`liveBridges.ts`).

`SaveData` version 2 (`SAVE_VERSION`, `src/sim/save/schema.ts`): `seed`, `inventory` (items, equipped,
stims, currencies, `nextId`), `run` (kills, deaths, sectors cleared, compliance,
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

Production builds group recorded effects by scope in `scripts/vite-soundPacks.ts`.
Place prefetch and the sample bank use the same hashed URL for each sector.
The bank shares one request per scope and slices a fresh buffer for every decode.
It retains the compressed bytes of visited scopes for its lifetime (up to 3.26 MB
across the current six packs). Decoded local cues still follow sector changes.
Development, review-only effects and failed pack reads use individual Ogg files.

## 8. Build, test and delivery

### 8.1 What `npm run verify` runs

```mermaid
flowchart LR
  tc["tsc --noEmit"] --> lint["biome check"]
  lint --> arch["depcruise and source size limits"]
  arch --> unit["vitest run (tests/unit)"]
  unit --> br["vitest browser (tests/browser, Chromium, SwiftShader)"]
  br --> build["vite build"]
  build --> e2e["playwright (tests/e2e on vite preview, forceWebGL)"]
  e2e --> os["openspec validate --all"]
  os --> trace["npm run spec:trace"]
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
  pr(["Pull request or push"]) --> setup["checkout, Node 26, npm ci"]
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

1. One folder per module, named for what it does; one `index.ts` as its public entry. Next to
   it only declared contract files are imported by name (T): every `types.ts` and `schema.ts`, and the
   files in `CONTRACT_FILES` (`scripts/architecture-layers.ts`), most of which load before the index of
   their folder or on demand. A folder without an `index.ts` has no such check yet.
2. Numbers that a designer would tune live in the module's own `tuning.ts` (as `sim/items/tuning.ts`,
   `sim/level/tuning.ts`, `game/view/actors/tuning.ts` do).
3. No reaching into another module's internal files; import its `index.ts` or contract file (T).
4. Third-party imports follow the adapter policy in section 5 (T). Include new integrations
   in that policy and update the CLI fixture when a package needs special resolution.

5. `src/sim` imports neither `src/engine`, `src/game`, `three` nor browser-only packages (T), and
   has no `Math.random(` or `Date.now(` (T; `tests/unit/sim-purity.test.ts` also bans
   `performance.now` and DOM globals). Its folders import only downwards in the order of `SIM_LAYERS` (T).
6. `src/engine` imports neither `src/game` nor `src/sim` (T). Three.js uses the entries in section 5 (T).
7. Views, HUD, audio and story read simulation state and events and never write them. Changes to
   game state go through the local session by tick or validated paused transaction.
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
   `src/sim/world/actions.ts`). `src/game/game.ts` only queues them; `step()` applies them through
   `src/sim/debugSandbox.ts` (`applyDebugCommand`, `godStep`), and `hurtPlayer` never kills while
   god mode is on. A recorded command list replays exactly (`tests/unit/sim/debugCommands.test.ts`).
   The number stays so the other gap numbers keep matching the allowlist comments.
2. **Folder cycle in `src/sim`. Closed (bead `Collex-1mh`).** The folders of `src/sim` have an order,
   `SIM_LAYERS` in `scripts/architecture-layers.ts`: a file imports its own folder and lower ones, never a
   higher one. Leaf modules are in `sim/core`, reached through its `index.ts`; the state of a running floor
   (traits, `Sim`, actions, events, navigation) is in `sim/world`; the files directly in `src/sim` put the
   parts together. `boundaries.test.ts` rejects an import against the order and a folder without a place in it.
   The number stays so the other gap numbers keep their meaning.
3. **Library adapters.** The source import scan and dependency-cruiser share the permitted
   paths in `engineering/policies/library-adapters.json`. A trailing slash grants a directory.
   An empty list blocks all imports, including unresolved imports of Anime.js. Library Lab uses the engine adapters and the narrow D3 exports.
   The game loads the Ink sample on demand. It reads a separate story instance so running the
   sample cannot change a character's visit counts.
4. **Game layer boundaries.** The view reads label and feedback contracts without importing
   the HUD. The HUD reads visit counts from the active narrator via a per-game callback.
   Station greetings use `src/game/contracts/greetings.ts`. The architecture checks reject
   direct view-to-HUD and HUD-to-story imports. HUD consumers of view metadata, including
   the world atlas and debug atlas, still read `game/view/level/tilesets.ts` (Collex-4y4). The rules `hud-view-readers-only`, `view-no-story` and
   `story-no-projection` reject every new crossing.
5. **Deep imports.** Closed: every import into a folder with an `index.ts` uses it or a contract file
   (rule 1), and `boundaries.test.ts` fails on a new one. These folders have no `index.ts`, so their files
   are still imported by name: `sim/world` (on purpose, see gap 2), `sim/content`, `sim/npc`, `sim/save`,
   `sim/math`, `sim/spatial`, `sim/lore`, `engine/sectors` and the parts of `game/` that only the shell uses.
6. **Large files.** Section 4.1 lists the largest modules. Prioritize cohesive splits with
   behavioral tests. The file-size gate also covers CSS. See `Collex-uoy`.
7. **Runtime wiring.** The HUD uses the overlay machine and ordered widget registry.
   Compare the runtime library list with section 5 before adding new debug samples.
   See `Collex-dq2`.
8. **Continuous integration.** The workflow now runs on pushes to main and pull requests.
   Deployment is separate. Section 8.2 describes the jobs.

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
| **1. Break cycles & standardize contracts** | Clear gap 4 without breaking imports (gaps 1, 2 and 5 are closed) | Move `tilesets` data out of `game/view/` so `hud/` stops importing `view/`. |
| **2. Canonicalize OpenSpec specs** | Establish `openspec/specs/` truth from shipped changes | Archive completed `openspec/changes/*` into `openspec/specs/{world-generation,npc-generation,quest-system,dialogue-system,persistence}` as each feature stabilizes (`openspec-archive-change`). |
| **3. Check runtime wiring** | Keep the module graph current | Verify active consumers and retirement paths before adding new adapters. |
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

## 13. Repository conventions and runtime details

- Simulation systems emit into `sim.events`. The presentation layer can use the engine bus.
- The development and test hooks are described in section 6.6. Browser tests explicitly
  enable test mode on the preview build.
- The game uses its own navigation grid and collision logic. Package suggestions in
  `AGENTS.md` are options for new functionality.
- Work lands on `main`. CI also accepts pull requests from other contributors.
- View replacement preserves the running simulation. Section 9 describes the teardown
  contract and the limits of hot replacement.

## 14. System & Execution Relationship Maps

### 14.1 Input, simulation and presentation

The frame-rate target is 60 FPS. The [hardware measurements](docs/engineering/quality-gates.md)
show remaining frame-time spikes and a reproducible device-loss case. The diagram
shows the intended data flow. It makes no latency or frame-rate guarantee.

```mermaid
flowchart LR
  subgraph Input["1. Input (src/engine/input.ts)"]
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

  subgraph GPU["4. Render & HUD (src/engine/look.ts, src/game/hud/)"]
    INST["InstancedMesh Batches (<= 300 draw calls, mid tier)"]
    POOL["Pooled Particles, FlashLights & WorldText"]
    HUD["HUD updates, charts and motion"]
    CAM --> INST --> POOL --> HUD
  end
```

### 14.2 Sector I Hub (`Outpost-04`) & Sector 01 Core Gameplay Loop

```mermaid
flowchart TD
  subgraph Hub["Outpost-04: Projection Sanctuary (Sector I Hub)"]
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
  EVENTS["Typed SimEvent Queue (src/sim/world/events.ts)"]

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

## 15. Sector assets and GPU memory

### 15.1 Residency and loading

The eager enemy kind lists supply stable identifiers. Sector metadata loads on demand.
Run `node scripts/sectorLoading.ts` to inspect the production dependency graph and entry
size. Browser transfer checks use cold contexts and count resources separately from JS size.

The [level view](src/game/view/level/index.ts) resolves the current tileset against
the [sector manifests](src/engine/sectors/manifests.ts). Each mount selects a memory budget before loading or evicting assets.
Minimal and low use 256 MiB, mid uses 512 MiB, and high and ultra use 1,024 MiB.
A scope change evicts inactive entries and checks the new budget. A same-sector
remount updates the budget without disposing textures in use.

The [asset cache](src/engine/assets/assetCache.ts) shares pending requests. A
new view can adopt an unfinished download during travel. If nobody adopts it,
completion releases its resources. Failed downloads can retry immediately.
The actor pool keeps its shared templates in core even on a cold title start.

[Level preparation](src/game/view/level/index.ts) loads props, landmarks and
surface maps in parallel. The [outpost mount](src/game/view/level/outpostHubMount.ts)
owns crew routines, rack updates and nearby shadow casters. During travel the
opaque progress screen stays up through scene compilation and post-process
warm-up. During the final covered frames the [loading screen](src/game/overlays/loadingCircle/circle.css)
paints black at 99.6% opacity over the HUD at 0.4%. This makes the browser
composite the actual HUD once before its fade. The loading screen restores
the camera's HUD settings before opening.
The optional orbital effect starts on arrival so its animation clock
runs alongside the camera move.

Before the title, the download plan captures the original outpost and seed. New
characters then enter the corridor in simulation. The game prepares sounds for
that exact level, the inventory figure and the HUD fade alongside downloads.
The inventory renderer reads the selected contour and weapon quality before
scene construction. The matching view factory waits for this work once. Only the optional inventory
and HUD preparation can use the preview deadline. Recorded effects finish decoding
or use the synthesized fallback before the camera moves. A
different level prepares its own effects. Enemy and boss skins decode to
unflipped bitmaps before shader warm-up and release them with their textures.

Later sector maps wait until the outpost is visible, behind the next likely
destination. The first scene
rehearses the arrival pose once. A matching start takes it from the scene shelf and
draws the entry pose without another shader warm-up. A different destination builds
and warms normally. Before compiling, the first update drains any dependent
material and equipment loads through `src/game/view/entryAssets.ts`. If a shelved
scene attaches new assets it also refreshes its shaders. A wall video that misses
its opening deadline retains the still material for that visit.
For animated arrivals the loading circle covers a short run of
entry frames. The game waits for a stable frame interval and GPU completion before
starting the camera and overlay clocks. The speculative download delay starts then.
Adaptive resolution ignores title frames so the title cannot lower the initial
play resolution and trigger render target reallocations during movement. During Sector I play, [floor prediction](src/sim/systems/earlyFloor.ts)
reads the checkpoint or current descent without opening a run. The generation worker
prepares the predicted floor in the three-entry cache. Only the exact theme, seed, floor
and zone can consume it. A miss still uses the normal deterministic generator.

K-04 combines the KayKit rig with procedural foot planting and weapon grips. On death
the procedural layer fades out to a timed animation clip. See the [local BVH comparison](docs/engineering/motion-2026-12-31.md).

The [Chromium soak test](tests/browser/assetMemorySoak.browser.test.ts) checks
loader estimates and renderer geometry and texture counts after 20 unloads.
It does not measure total driver memory.

The production build packs character animation banks with gzip. Both the
character loader and enemy kits use `loadPackedGltf` to recognize the gzip
header before parsing. Development serves the original GLBs at the same URLs.
The title and sector Playwright tests measure actual browser transfers against
the limits in [GAME.md](GAME.md). The per-place file lists also have a separate
size check for every tier.

Each set of view factories shares a [sector loader](src/game/sectors/registry.ts).
During level preparation it imports the destination sector alongside floor and
landmark downloads. The five chunks hold the prop mappings for all 21 places.
The loader releases inactive bundle references on travel. JavaScript modules
can stay in the browser module cache. Simulation code can also reach the
rosters independently.

[Background downloads](src/game/placeDownloads.ts) read the next likely place's
mapping without changing the active sector. A pause, a newer destination or
shutdown invalidates pending lists. Data Saver prevents speculative imports.
Only the on-demand debug gallery and content checks need the full prop catalog.

```mermaid
flowchart LR
  LEVEL["Level view"] --> MATCH["Resolve tileset and scope"]
  MATCH --> CHUNK["Import one sector prop table"]
  CHUNK --> LOADER["Asset loader"]
  MATCH --> LOADER
  LOADER --> CACHE["Surfaces, props, characters and animation clips"]
  CACHE --> TRACKER["Residency tracker"]
  MATCH -->|"scope change"| EVICT["Evict inactive scopes"]
  EVICT --> TRACKER
  TRACKER -->|"release resources"| GPU["Textures and geometry"]
```

### 15.2 Footprint and eviction

The asset totals below count file bytes in `public/assets/` on the measured
revision. They exclude workspace metadata. Compressed file size cannot establish
peak VRAM use.

| Directory | Files | MiB |
|---|---:|---:|
| `arsenal/` | 50 | 16.84 |
| `bosses/` | 18 | 2.64 |
| `characters/` | 39 | 7.24 |
| `devices/` | 2 | 2.05 |
| `enemies/` | 113 | 17.44 |
| `field/` | 13 | 4.06 |
| `landmarks/` | 36 | 8.26 |
| `murals/` | 20 | 4.02 |
| `patterns/` | 3 | 1.42 |
| `props/` | 41 | 3.41 |
| `sounds/` | 594 | 3.17 |
| `textures/` | 158 | 55.13 |
| `towers/` | 1 | 0.12 |
| `transmissions/` | 8 | 5.93 |

The [loader](src/engine/assets/loader.ts) estimates texture bytes from dimensions
and mipmaps, geometry bytes from buffers, and animation bytes from tracks. The
[residency tracker](src/engine/assets/memoryBudget.ts) protects core assets.
The [20-cycle soak](tests/unit/engine/memorySoak.test.ts) checks estimated costs
and disposal. It does not sample the driver’s allocation counters. Verify actual
device memory on the target hardware before signing off a tier.
