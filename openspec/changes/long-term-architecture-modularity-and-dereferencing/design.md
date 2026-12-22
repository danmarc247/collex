# Design: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Architecture & Design Pattern

### 1. Memory & State Isolation (`src/sim/`)
- Remove module-scope `Map` and `Set` collections from simulation files (e.g., `src/sim/systems/tactics.ts`, `src/sim/usage.ts`).
- Store session state either in ECS component traits attached to entities or inside `WeakMap<World, StateObject>` instances managed by the simulation runner.
- When a `Sim` world instance is torn down, garbage collection reclaims all sidecar state automatically with zero cross-world leakage.

### 2. Lifecycle & Abort Signals (`src/engine/`, `src/game/`)
- Standardize all event listeners and observers (`ResizeObserver`, `MediaQueryList`, `window`, `document`) to accept an `AbortSignal` via `AbortController`.
- Implement `Disposable` (`dispose(): void`) across engines, viewports, tickers, and HUD controllers that aborts signals and removes listeners cleanly.
- Expand `AssetResidencyTracker` in `src/engine/assets/memoryBudget.ts` and `loader.ts` to track character skeletons, animation clips, surface textures, and prop caches, verified through a strict 20-cycle create/dispose soak test.

### 3. Adapter Isolation & Dependency Cruiser
- Maintain clear adapter modules for external libraries (`gsap`, `d3`, `animejs`, `inkjs`, `tone`, `zzfx`, `xstate`, `three/webgpu`).
- Enforce dependency rules in `.dependency-cruiser.cjs` so feature modules never import external libraries directly.
- Route `src/game/hud/debug/librarySamples.ts` and similar debug inspectors through `src/engine/audio/` and `src/game/story/` adapters.

### 4. Data-vs-Logic Decomposition
- Identify modules exceeding 800 lines (rosters, outpost services, skill catalogs, destructibles, boss choreography, character math).
- Extract raw data tables, stat dictionaries, and configuration lists into pure declarative `*.data.ts` files.
- Keep operational logic in concise behavioral modules (`<500` lines each).

### 5. Composable Pipelines & Registries
- Replace hardcoded function calls in `src/sim/step.ts` and `src/game/hud/index.ts` with extensible registration registries (`registerSimPhase`, `registerHudWidget`) supporting explicit execution priorities and `Disposable` teardown.

### 6. Order of the splits (22 Dec 2026)
The owner asked on 22 Dec 2026: "modularize a lot". 25 source files have more than 1,300 lines, and the same few files change on almost every open branch: `game.ts` in 41 commits within three days, `hud.css` 32, `hud/index.ts` 29, `level/index.ts` 28, `combat.ts` 22, `step.ts` 19.

Options:
- **All at once, now:** nine open branches would conflict in nearly every file.
- **After all other work:** new code keeps growing the big files, and sessions keep colliding in them.
- **In two rounds (chosen):** first the large files nobody edits, at once; then the shared files, right after the common batch-2 is on `main`, in a short window in which only one session writes them.

Round 1, no open branch touches them: the rosters of Sectors II to V, `outpostServices.ts`, `skillCatalog.ts`, `craftingParadox.ts`, `characterMath.ts`, `bossTelegraphs.ts`, `sounds.ts`, `ai/bossChoreography.ts`.

Round 2, one file per commit: `step.ts` (ordered phases), `game.ts` (boot, loop, commands, scene change, view sync, one module per outpost), `hud.css` (one style sheet per panel), `hudSync.ts` (one feed per panel), `create.ts`, `save.ts` and `flow*.ts` (one module per Sector), `combat.ts`, `actors/index.ts`, `level/index.ts`, `strings.ts`, `tuning.ts` (one file per area), then `act2FoundryHazards.ts`, `trapsAndDestructibles.ts`, `hubBountyPanel.ts`, `skills.ts`, `sector3Progress.ts`, `generate.ts`.

Rules for every split:
- No change in behaviour: the same exports through the old path, the same goldens, snapshots and random draws in the same order.
- One commit per file, so a problem can be reverted alone.
- Modules nothing imports (`Collex-dcke`) are not split; they get deleted or wired up first.
- A size check holds the result: a new source file has at most 500 lines, and a file above that may shrink but not grow.

The size check (`scripts/file-size-check.ts`, part of `npm run architecture:check`):

Problem: nine open branches started before the check and still grow large files. An exact limit stored today fails when they are merged, although nobody did anything wrong.

- **Add the check after batch-2:** no false alarm, but until then nothing stops new large files.
- **Warn only:** never blocks a merge, and is ignored like most warnings.
- **Exact limits now, one command for old branches (chosen):** the check fails from the start. After merging a branch that started before the check came to main (`c4dfddc`), run `npm run size:check -- --rebaseline` once; nobody else uses it, and the error message says so. The higher limits are then visible in the diff of `engineering/file-size-limits.json`. In everyday work only `--write` is used, which lowers limits and never raises them.

Second question, how strictly limits follow a shrinking file:

- **Always exact:** every removed line needs a limit update, so branches that touch `game.ts` conflict in the limits file as well.
- **Never demanded:** a file split from 1,800 to 900 lines may silently grow back.
- **With slack (chosen):** the check asks for a lower limit once a file is 50 lines or more below it, or no longer needs one.

### 7. Plan for the big shared files (22 Dec 2026)

Plan only, no code yet. Files: `game.ts` (1,781 lines), `hudSync.ts` (1,500), `step.ts` (499), `create.ts` (235), `save.ts` (1,104), `flowState.ts` (1,128), `flowZone.ts` (995), `flowHub.ts` (986), `flowBoss.ts` (418) and `hud.css` (2,731). `boot.ts` is done: address settings, crash path and waiting test hooks are in `boot/`.

Every file keeps its path and its exports and gets a folder of the same name. Each step is one commit that moves one concern.

| Order | File | May start when | Open branches that touch it |
|---|---|---|---|
| 1 | `game.ts` | `land/sector45-sim` is on `main` | attack-lock, auto-pickup, campaign-end, finale-entry-2, landmarks |
| 2 | `hudSync.ts` | same | campaign-end, settings-atlas, rarity-unlock-message; one old commit on `t3/optimize-chrome-frame-performance` (+113/-87) |
| 3 | `flow*.ts` | save recovery (`Collex-1s5i`) is on `main` | campaign-end, save-recovery |
| 4 | `save.ts` | same, after `flow*.ts` | save-recovery |
| 5 | `step.ts` | after `flow*.ts` | auto-pickup, enemy-ailments, campaign-end |
| 6 | `hud.css` | `impl/low-health` is on `main` | low-health, auto-pickup, finale-entry-2, polish-collapse-fix |
| – | `create.ts` | not planned, see below | save-recovery, campaign-end |

#### 7.1 `game.ts`

Problem: `createGame` is one function of almost 1,600 lines in which 42 `let` variables, and as many objects, are shared by everything.

- **One shared context object** that every module gets: quick to do, but every module can still change everything, so nothing becomes easier to understand or test.
- **Events between the modules:** loose coupling, but the order of work within a frame is no longer visible, and that order is part of the behaviour.
- **Controllers that own their state (chosen):** each `createX(deps)` keeps its variables private and returns a few functions. `game.ts` creates them, connects them and holds the order of a frame. It is the pattern of `createSkillLatch`, `createFlashLimiter` and `createPlaceDownloads`.

Some controllers need each other before both exist (the HUD needs the intents, the intents need the HUD). The one created later is passed as a function, `hud: () => Hud`. No module in `game/` imports `game.ts`.

| Step | Module in `src/game/game/` | Owns | Interface |
|---|---|---|---|
| 1 | `types.ts`, `tuning.data.ts` | – | `GameOptions`, `Game`, `ZoneTensionTelemetry`, `GAME` |
| 2 | `targets.ts` | – | `enemyNear`, `stationNear`, `dropNear`, `attackRange`: pure queries on the world |
| 3 | `autoplay.ts` | bot, on/off, last signal, two window listeners | `enabled()`, `nextActions()`, `emit()`, `dispose()` |
| 4 | `audioMix.ts` | reused mix object | `mixFor(position)` |
| 5 | `zoneTension.ts` | tension, music cache, climax timer, fog base | `update(x, z, dt)`, `triggerClimax(x, z)`, `hints()`, `levelChanged()`, `telemetry()`, `setMusicDriver()`, `dispose()` |
| 6 | `screenFeedback.ts` | hit stop, screen flash | `handle(events)`, `hitStop(dt)` |
| 7 | `hubAccess.ts` | router, shortcuts, panel opened by shortcut, proving mode, seen beats, cleared zones | `openNearStation()`, `levelChanged(scene)`, `panelStillAllowed(run)`, `seenBeatIds`, `dispose()` |
| 8 | `worldTerminal.ts` | the terminal in Outpost-04, its key listener | `rebuild()`, `captured()`, `update()`, `probe()`, `dispose()` |
| 9 | `playerInput.ts` | aim, cursor, clicked station and clicked item, latches | `read(dt)`, `clickDrop(id, x, z)`, `takeLatches(actions)`, `release()`, `cursor` |
| 10 | `levelViews.ts` | views, `rebuilding`, `levelBuilt`, `warming`, fade goal, level group | `build()`, `travel(label, work)`, `update(events, frame)`, `state`, `dispose()` |
| 11 | `intents/{flow,settings,debug}.ts` | god mode mirror, decay override | the `HudIntents` of the area, joined in `intents/index.ts` |
| 12 | `present.ts`, `titleView.ts` | event buffers, frame info | `present(alpha, dt)` in today's order |
| 13 | `session.ts` | loaded save, autosave clock | `createStartSim(opts)`, `begin(request)`, `persist()` |
| 14 | `testHooks.ts` | held test actions, presented tick | the test half of `Game` |
| 15 | `loop.ts` | accumulator, frame rate, adaptive resolution | `start()`, `stop()` |

What must not change, because the order is behaviour:
- Listeners on `window`: `resize`, `collex:vfx-preview`, the terminal's `keydown` in the capture phase **before** the input's, the hub shortcuts after it.
- Objects added to the scene: cursor, title sculpture, particles, then the views, then the terminal. three.js orders transparent objects by id.
- Within a frame: feedback, camera, views, terminal, tension, fade, cursor, sound, story, Collapse, HUD, title, particles, draw.
- Within a step: queued commands, terminal, `step()`, then the events. `dispose()` in today's order.

Proof for every step: the same 6 scenes and seeds with a fixed list of actions in test mode, before and after, compared by `snapshot()`, `probe()`, draw calls, triangles and picture. Then the browser tests of the area. The title, the real-time loop and real input do not run in test mode, so before the push the e2e files `boot`, `new-game`, `title-before-level` and `sector1-gate` run in the short lane.

Where the lines of the open branches go (the final list goes into a bead after the push):

| Branch | Lines | New place |
|---|---|---|
| attack-lock | held attack in `readInput`; `enemyNear` moved to `heldAttack.ts`; hub shortcut table | `playerInput.ts`; replaces `enemyNear` in `targets.ts`; `hubAccess.ts` |
| auto-pickup | first command at the start; setting; `reload` | `game.ts`; `intents/settings.ts`; `intents/flow.ts` |
| campaign-end, finale-entry-2 | finale commands; melting HUD; subtitles; conversation and gate in the HUD data; widget | `game.ts` (`simStep`); `present.ts`; `present.ts`; `present.ts`; `game.ts` |
| landmarks | one more argument for `audio.setScene` | `levelViews.ts` |

#### 7.2 `hudSync.ts`

Problem: `build()` is one function of about 800 lines that keeps its memory in 58 `let` variables.

- **One function per part of the HUD on a shared cache object:** short files, but every part can still overwrite the memory of another.
- **One feed per panel (chosen):** `createXFeed()` with `read(...)` and `reset()`, as `createPassivesFeed` in `combatHudFeed.ts` does already. `createHudSync` holds the order and fills the patch.

Folder `src/game/hudSync/`: `tuning.data.ts`, `prompts.data.ts`, `types.ts`, `dirtyKeys.ts`, and the feeds `floats` (damage numbers and subtitles, they share one id counter), `minimap`, `enemies`, `loot`, `character` (level, currencies, stock, counters), `skills`, `boss`, `proving`, `clearance`, `outpostPanels` (stash, bounties, telemetry), `sector2` (hazards and Outpost II), `prologue`. Order of the moves: data and types, then the feeds nobody else reads (`character`, `skills`, `proving`, `sector2`, `prologue`, `outpostPanels`), then `boss` and `clearance`, last `floats`, `loot`, `minimap`, `enemies`.

What must not change:
- The enemies are read **once** per frame; `enemies` fills the bars, the minimap lists, the boss and the stragglers in that single pass.
- The patch object and unchanged parts keep their identity. The panels compare by identity and would redraw otherwise.
- Reused pools stay reused, no new arrays per frame.
- `reset()` clears exactly what it clears today; the subtitles, the level and the state of the gate stay.

Proof: old and new next to each other on the same running simulation, every frame compared by value and by "same object as in the last frame", in all five outposts and a Zone of each Sector. Then `outpostLiveSync`, `hudWiring`, `skillLoadoutWiring`, `enemyNameplatesLiveSync`, `combatHudFeed`.

Open branches: settings-atlas replaces the gate lines with its own `campaignFeed` (in `createHudSync`); rarity-unlock-message changes the event loop (`floats`); campaign-end changes one condition (`sector2`). **To decide before the start:** the commit `9911e11` on `t3/optimize-chrome-frame-performance` rewrites the enemy pass for speed. Land it first or drop it; after the split it no longer applies.

#### 7.3 `flow*.ts`

Problem: the files are cut by layer (state, hub, zone, boss), and each holds the same code for Sectors I, II and III. Sectors IV and V already have files of their own (`lateSectorProgress`, `lateSectorRun`, `lateSectorFlow`).

- **Keep the layers, cut each into three:** small moves, but a change to one Sector still touches four folders.
- **By Sector (chosen):** a change to a Sector stays in one folder, as with Sectors IV and V.
- **One generic Sector for all:** the shortest code, but the three differ in details, so it would change behaviour. Possible later, as a change of its own.

Folder `src/sim/systems/flow/`:
- `sector1/`, `sector2/`, `sector3/`, each with `types.ts`, `state.ts` (live state, save bridge), `zone.ts` (deploy, descend, extract), `bossStep.ts` (from `flowBoss.ts`), `hub.ts` (authorizations, travel to the outpost)
- `enterLevel/`: one file per part of today's 230-line function, called in the same order: clear the old level, reset the Sector runs, hub systems, place the player, Foundry ground, spawn enemies, campaign floor, arrive at a hub
- `playerStats.ts` (equipment snapshot, `refreshStats`, passives), `prologue.ts`, `campaign.ts` (finale, levels after it, restock level), `hubs.data.ts`
- `travel.ts` (exit, travel, respawn, death penalty), `nearStation.ts`
- `commands.ts`: a table from command type to handler, with the handlers in `commands/{stim,items,travel,outpost2,crafting}.ts`

Imports go one way: types, state, enterLevel, zone, hub, travel, commands. `flow.ts`, `flowState.ts`, `flowHub.ts`, `flowZone.ts` and `flowBoss.ts` stay as facades. `flowBoss.ts` keeps the three `registerSectorStepHandler` lines, in the order I, II, III. The three `WeakMap`s with the live state are moved, never copied.

Order of the moves: `hubs.data`, types, `playerStats`, `prologue`, `campaign`, the three states, `enterLevel`, zones, boss steps, hubs, travel, commands.

Proof: old and new one after the other (never two worlds at once, their entity numbers differ) through the autoplay bot and random commands, all five Sectors, every step compared by summary, events and all three random streams. Then the Sector, prologue and `sectorTransitions` tests.

#### 7.4 `save.ts`

A broken save is the worst thing that can happen to a player, so this file moves alone, in one push of its own.

Folder `src/sim/save/`: `types.ts`, `liveBridges.ts` (the registered readers and restorers of the Sectors), `schemas/{inventory,stash,loadouts,sectorProgress,sectors,prologue,outpost2}.ts`, `schema.ts` (`SaveSchema`, `SAVE_VERSION`), `defaults.ts`, `write.ts` (`toSave`), `restore.ts` (`applySave` and its parts), `parse.ts` (old versions, `parseSave`).

Order of the moves: types, bridges, schemas, defaults, write, restore, parse.

Proof: `toSave` gives the same text, key by key and in the same order, for at least 1,000 random characters. `parseSave` gives the same result for those saves, for every stored old save in the tests, and for damaged versions of them (a field missing, a wrong type, a wrong version). Then the save tests and the e2e file `new-game`.

save-recovery adds one line each to the types, `schema.ts`, `write.ts` and `restore.ts`; it lands first.

#### 7.5 `step.ts`

499 lines and right at the limit: the next feature pushes it over.

Folder `src/sim/step/`: `commands.ts` (order of the commands) with the handlers in `commands/{debug,skills,items,chassis}.ts`; the phases `foundryHazards.ts`, `survivalPassives.ts` (with the adrenaline speed), `interact.ts` (press detection), `provingBay.ts`, `fieldEncounters.ts`. `step()` stays in `step.ts` and becomes a list of about 30 calls that can be read from top to bottom.

Task 5.1 asks for a registry in which phases register themselves with a priority.
- **Registry:** a new phase needs no edit in `step.ts`, but the order of the rules is then spread over many files, and it costs a lookup in every step. Sectors already have one, `onStep`.
- **A visible list (recommended):** the order stands in one place, and a new phase is one line. Branches that each add a line there merge without trouble.

If the owner agrees, 5.1 changes to "phases are named functions, called from one ordered list". **To decide before the start.**

Proof as in 7.3. auto-pickup adds one command (`commands.ts`), campaign-end changes one condition (`foundryHazards.ts`), enemy-ailments adds one call to the list and has already moved the adrenaline speed to `systems/adrenalineSpeed.ts`.

#### 7.6 `create.ts`

Stays as it is. It has 235 lines and one concern, and `createSim` is a sequence in which every line depends on the ones before it, including the order of the random streams. Cutting it would only add jumps. If the save recovery makes it grow, the part that restores progress moves to `save/restore.ts`.

#### 7.7 `hud.css`

Problem: later rules override earlier ones, so the order of the rules is the look of the game.

- **Collect all rules of a panel in one file:** the best result to read, but rules change places and the look can change.
- **Cut at the existing headings and keep the order (chosen):** `hud.css` becomes a list of `@import` lines, in the same order.

Folder `src/game/hud/hud/`, about 22 files: tokens, playing layer, buttons, dialogs, inventory, stations, decay, conversation, Collapse, nameplates, hotbar, data-matrix look, atlas inspector, menu navigation, intro loader, panel hardware, status chips, Sector atlas, compact mode, dock, small windows, utilities (stays last).

Proof: the built style sheet is byte for byte the same before and after. That covers every screen, so no look sign-off is needed. `cssFontFloor.test.ts` reads `hud.css` directly and must follow the imports.

Collecting the rules per panel can follow file by file, each with pictures for the owner.

Open branches: low-health goes to `dock.css`, auto-pickup to `dialogs.css`, finale-entry-2 to `conversation.css`, polish-collapse-fix to `smallWindows.css`.
