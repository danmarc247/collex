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

`game.ts`, `hudSync.ts`, `flowZone.ts` and `save.ts` were the first four splits. The sections below preserve the original design decisions. See `verification.md` for the final file sizes and test results. Files at the start: `game.ts` (1,781 lines), `hudSync.ts` (1,500), `step.ts` (499), `create.ts` (235), `save.ts` (1,104), `flowState.ts` (1,128), `flowZone.ts` (995), `flowHub.ts` (986), `flowBoss.ts` (418) and `hud.css` (2,731). `boot.ts` is done: address settings, crash path and waiting test hooks are in `boot/`.

Every file keeps its path and its exports and gets a folder of the same name. Each step is one commit that moves one concern.

| Order | File | May start when | Open branches that touch it |
|---|---|---|---|
| done | `game.ts` | - | attack-lock, auto-pickup, campaign-end, finale-entry-2, landmarks (7.1 says where their lines go) |
| done | `hudSync.ts` | - | settings-atlas, rarity-unlock-message, tutorial-map, finale-entry (7.2 says where their lines go) |
| done | `save.ts` | - | tutorial-map, relic counter (7.4 says where their lines go) |
| done | `flowZone.ts` | - | - |
| 1 | the other `flow*.ts` | `impl/campaign-end` is on `main` | campaign-end |
| 2 | `hud.css` | `impl/low-health` is on `main` | low-health, auto-pickup, finale-entry-2, polish-collapse-fix |
| – | `step.ts` | dropped: 498 lines, and auto-pickup and enemy-ailments both change it | auto-pickup, enemy-ailments |
| – | `create.ts` | not needed (237 lines) | - |

#### 7.1 `game.ts`

Problem: `createGame` is one function of almost 1,600 lines in which 42 `let` variables, and as many objects, are shared by everything.

- **One shared context object** that every module gets: quick to do, but every module can still change everything, so nothing becomes easier to understand or test.
- **Events between the modules:** loose coupling, but the order of work within a frame is no longer visible, and that order is part of the behaviour.
- **Controllers that own their state (chosen):** each `createX(deps)` keeps its variables private and returns a few functions. `game.ts` creates them, connects them and holds the order of a frame. It is the pattern of `createSkillLatch`, `createFlashLimiter` and `createPlaceDownloads`.

Some controllers need each other before both exist (the HUD needs the intents, the intents need the HUD). The one created later is passed as a function, `hud: () => Hud`. No module in `game/` imports `game.ts`.

Done on 22 Dec 2026: `game.ts` has 432 lines (1,742 before) and holds creation, connections, start and `dispose()`. The modules, in the order they were moved:

| Step | Module in `src/game/game/` | Owns |
|---|---|---|
| 1, 2 | `types.ts`, `tuning.data.ts`, `targets.ts` | – |
| 3 | `autoplay.ts` | bot, on/off, last signal, two window listeners |
| 4 | `audioMix.ts` | reused mix and listener objects |
| 5 | `zoneTension.ts`, `tensionMusic.ts` | tension, climax timer, fog base; what the music heard last |
| 6 | `screenFeedback.ts` | hit stop, screen flash |
| 7 | `hubAccess.ts`, `hubShortcuts.data.ts` | router, shortcuts, panel opened by shortcut, proving mode, seen talks, cleared Zones |
| 8 | `worldTerminal.ts` | the terminal in Outpost-04, its key listener |
| 9 | `heroPosition.ts`, `playerInput.ts`, `clickOrders.ts` | position on screen; aim, cursor, latches; the order that waits for the hero to arrive |
| 10 | `levelViews.ts`, `viewport.ts` | views, rebuilding, fade goal, level group; adaptive resolution |
| 11 | `startState.ts`, `saving.ts` | loaded save; autosave clock |
| 12 | `intents/{settings,flow,debug,story}.ts` | god mode mirror, decay override |
| 13 | `simSteps.ts` | events since the last rendered frame |
| 14 | `present.ts`, `hudFrame.ts`, `storyFrame.ts`, `titleView.ts` | – |
| 15 | `testHooks.ts`, `bench.ts`, `loop.ts`, `pageEvents.ts` | held test actions; accumulator, frame rate; page listeners |

What must not change, because the order is behaviour:
- Listeners on `window`: `resize`, `collex:vfx-preview`, the terminal's `keydown` in the capture phase **before** the input's, the hub shortcuts after it.
- Objects added to the scene: cursor, title sculpture, particles, then the views, then the terminal. three.js orders transparent objects by id.
- Within a frame: feedback, camera, views, terminal, tension, fade, cursor, sound, story, Collapse, HUD, title, particles, draw.
- Within a step: queued commands, terminal, `step()`, then the events. `dispose()` in today's order.

Proof for every step: old and new `game.ts` ran in Node with the real simulation, the same scripted input (12 places, real time and test mode) and stand-ins for GPU and page. Every call to camera, sound, HUD, views, listeners and simulation was logged and had to match in content and order. At the end: 96 runs of 150 frames, 365,844 calls, no difference; eight lines were never reached and were compared by eye.

Where the lines of the open branches go (the final list goes into a bead after the push):

| Branch | Lines | New place |
|---|---|---|
| attack-lock | held attack in `readInput`; `enemyNear` moved to `heldAttack.ts`; hub shortcut table | `playerInput.ts`; replaces `enemyNear` in `targets.ts`; `hubAccess.ts` |
| auto-pickup | first command at the start; setting; `reload` | `game.ts`; `intents/settings.ts`; `intents/flow.ts` |
| campaign-end, finale-entry-2 | finale commands; subtitles, start of the melting HUD and of the Collapse; conversation, notice and gate in the HUD data; widget | `simSteps.ts`; `storyFrame.ts`; `hudFrame.ts`; `game.ts` |
| death-screen | cause of death before `DIED` | `hudFrame.ts` |
| save-choices | `resume_floor`, `resumeOffer()`; save warning | `intents/flow.ts`; `game.ts` |
| hazard-canisters | no flash for a contained explosion | `screenFeedback.ts` |
| landmarks | one more argument for `audio.setScene` | `levelViews.ts` |

#### 7.2 `hudSync.ts`

Problem: `build()` is one function of about 800 lines that keeps its memory in 58 `let` variables.

- **One function per part of the HUD on a shared cache object:** short files, but every part can still overwrite the memory of another.
- **One feed per panel (chosen):** `createXFeed()` with `read(...)` and `reset()`, as `createPassivesFeed` in `combatHudFeed.ts` does already. `createHudSync` holds the order and fills the patch.

Done on 22 Dec 2026. `hudSync.ts` has 166 lines (1,499 before) and only connects the parts. `src/game/hudSync/` has 20 files, the largest 186 lines:

| Part | Modules |
|---|---|
| Data and types | `tuning.data.ts`, `prompts.data.ts`, `types.ts`, `project.ts` (a point of the world on the canvas) |
| Passes over the world | `enemies.ts` with `enemyBars.ts`, `loot.ts`, `minimap.ts` (the minimap takes its enemies and drops from the other two) |
| Player | `character.ts`, `inventory.ts`, `ailments.ts`, `skills.ts`, `floats.ts` (damage numbers and subtitles, they share one id counter) |
| Level | `boss.ts`, `clearance.ts`, `sector2.ts`, `place.ts` (name of the place, station prompt, tutorial) |
| Outposts | `outpostPanels.ts` with `panelKeys.ts`, `proving.ts` |

What must not change:
- The enemies are read **once** per frame; `enemies` fills the bars, the minimap lists, the boss and the stragglers in that single pass.
- The patch object and unchanged parts keep their identity. The panels compare by identity and would redraw otherwise.
- Reused pools stay reused, no new arrays per frame.
- `reset()` clears exactly what it clears today; the subtitles, the level and the state of the gate stay.

Proof: old and new next to each other on the same running simulation, every frame compared by value, by the order of the keys and by "same object as in the last frame": no difference in more than 10,000 frames over outposts, Zones of all Sectors, bosses, the proving bay, level changes and resets. Faults put in on purpose were found. Unit tests of the parts: `tests/unit/game/hudSyncParts.test.ts`.

The commit `9911e11` on `t3/optimize-chrome-frame-performance` (a faster enemy pass) is not coming. `enemies.ts` is a module of its own so that the idea can be tried there with a measurement (Collex-u3fu).

Where the lines of the open branches go:

| Branch | Its change | New place |
|---|---|---|
| settings-atlas | `campaignFeed` replaces the three gate lines | `hudSync.ts`, the lines around `sector1Gate` |
| rarity-unlock-message | event loop, `noticeLine` | `floats.ts`, `read()` |
| tutorial-map | `placesReached` in the tutorial's values | `place.ts`, `prologueProgress()` |
| finale-entry | name of the boss from the world | `enemies.ts` (a field of `ActiveBoss`), `enemyBars.ts` (`barName`), `boss.ts` |
| finale-polish | `maxBarks` 40 | `tuning.data.ts` |
| boss-look | height of the boss bar | `enemies.ts` |
| ui-polish | name of the outpost | `place.ts`, or one line in `hudSync.ts` |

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

Done on 22 Dec 2026: `flowZone.ts` has 17 lines (995 before) and only names the exports. Per Sector `flow/sector{1,2,3}/` holds `status.ts` (progress, floors, values for the HUD), `floor.ts` (how a floor is built), `deploy.ts`, `descend.ts` and `extract.ts`, the largest 147 lines; `flow/activeDescent.ts` answers for all three. So `zone.ts` from the list above became five small files. A tool compared all 25 functions word for word with the old file and checked that every import still comes from the same module. On top, 200 random campaigns through every exported function gave the same results, HUD values, floors and saves.

Not merged on purpose: start and next floor are nearly the same three times. They differ in the locks, the light wall of Sector III and the Zone levels, so one version for all would be a change of its own.

Imports go one way: types, state, enterLevel, zone, hub, travel, commands. `flow.ts`, `flowState.ts`, `flowHub.ts`, `flowZone.ts` and `flowBoss.ts` stay as facades. `flowBoss.ts` keeps the three `registerSectorStepHandler` lines, in the order I, II, III. The three `WeakMap`s with the live state are moved, never copied.

Order of the moves: `hubs.data`, types, `playerStats`, `prologue`, `campaign`, the three states, `enterLevel`, zones, boss steps, hubs, travel, commands.

Proof: old and new one after the other (never two worlds at once, their entity numbers differ) through the autoplay bot and random commands, all five Sectors, every step compared by summary, events and all three random streams. Then the Sector, prologue and `sectorTransitions` tests.

#### 7.4 `save.ts`

A broken save is the worst thing that can happen to a player, so this file moves alone, in one push of its own.

Done on 22 Dec 2026. `save.ts` has 57 lines (1,098 before) and only names the exports. `src/sim/save/` has 14 files, the largest 184 lines:

| Part | Modules |
|---|---|
| Format | `types.ts`, `schema.ts` (`SaveSchema`, `SAVE_VERSION`), `schemas/{inventory,prologue,sector1,sectors,storage}.ts` |
| Out of the simulation | `write.ts` (`toSave`) |
| Into the simulation | `parse.ts` (old versions, `parseSave`), `restore.ts` (`applySave` and its parts) |
| Shared | `liveBridges.ts` (the registered readers and restorers of the Sectors, their `WeakMap`s moved, not copied), `sector1Progress.ts`, `records.ts`, `defaults.ts` |

`defaults.ts` (`resolveSaveDefaults`, `parseSaveWithDefaults`) is called only by tests; it is on the list in `Collex-dcke`.

The registry of semantic links (`scripts/semantic-deps.ts`) finds the same 16 links between saving and simulation as before. They now name `write.ts`, `parse.ts` and `restore.ts`, so `semanticRegistry.test.ts` expects these paths. The other way, to let the script map a folder back to its old file, would have hidden the more exact answer.

Proof: the old and the new file next to each other on 1,000 random characters: the text of the save with the order of its keys, the result and the error messages of `parseSave` (also for damaged and older saves), the defaults, and the state after `applySave`. No difference. Faults put in on purpose were found. The save tests stay as they were.

Where new fields go: one line each in `types.ts`, `schema.ts`, `write.ts` and `restore.ts`, optional or with a default.

| Branch | Its change | New place |
|---|---|---|
| tutorial-map | `placesReached` in the tutorial's save | `schemas/prologue.ts` |
| relic counter (implement-all) | a new optional field | `types.ts`, `schema.ts`, `write.ts`, `restore.ts` |

#### 7.5 `step.ts`

499 lines and right at the limit: the next feature pushes it over.

Folder `src/sim/step/`: `commands.ts` (order of the commands) with the handlers in `commands/{debug,skills,items,chassis}.ts`; the phases `foundryHazards.ts`, `survivalPassives.ts` (with the adrenaline speed), `interact.ts` (press detection), `provingBay.ts`, `fieldEncounters.ts`. `step()` stays in `step.ts` and becomes a list of about 30 calls that can be read from top to bottom.

Task 5.1 asks for a registry in which phases register themselves with a priority.
- **Registry:** a new phase needs no edit in `step.ts`, but the order of the rules is then spread over many files, and it costs a lookup in every step. Sectors already have one, `onStep`.
- **A visible list (recommended):** the order stands in one place, and a new phase is one line. Branches that each add a line there merge without trouble.

The shipped implementation keeps the fixed sequence and exposes four ordered extension points per world. Task 5.1 retains the typed registry and explicit disposal.

Proof as in 7.3. auto-pickup adds one command (`commands.ts`), campaign-end changes one condition (`foundryHazards.ts`), enemy-ailments adds one call to the list and has already moved the adrenaline speed to `systems/adrenalineSpeed.ts`.

#### 7.6 `create.ts`

Stays as it is. It has 235 lines and one concern, and `createSim` is a sequence in which every line depends on the ones before it, including the order of the random streams. Cutting it would only add jumps. If the save recovery makes it grow, the part that restores progress moves to `save/restore.ts`.

#### 7.7 `hud.css`

Problem: later rules override earlier ones, so the order of the rules is the look of the game.

- **Collect all rules of a panel in one file:** the best result to read, but rules change places and the look can change.
- **Cut at the existing headings and keep the order (chosen):** `hud.css` becomes a list of `@import` lines, in the same order.

Implemented in `src/game/hud/styles/` as 21 files covering tokens, playing layer, buttons, dialogs, inventory, stations, decay, conversation, Collapse, nameplates, hotbar, data-matrix look, atlas inspector, menu navigation, intro loader, panel hardware, status chips, Sector atlas, compact mode, dock, small windows, utilities (stays last).

Two production builds on 23 December 2026 produced the same four CSS filenames and byte-identical contents (SHA-256) before and after the split at `6832840e`. All 513 HUD unit tests and 128 Chromium tests passed. That covers every screen, so no look sign-off is needed. `cssFontFloor.test.ts` follows the imports since the split of `character.css`.

Collecting the rules per panel can follow file by file, each with pictures for the owner.

For future changes use `dock.css` for the action dock, `dialogs.css` for prompts, `conversation.css` for dialogue and `responsive.css` for small windows.

#### 7.8 Files above 800 lines that nobody has open (task 6.4)

Pure moves, checked by a tool: every declaration word for word the same, every import still from the same module.

| File | Lines before | Folder |
|---|---|---|
| `src/sim/systems/survivalPassives.ts` | 985 | 8 modules, the largest 264 lines |
| `src/sim/systems/hubBounties.ts` | 858 | 9 modules, the largest 173 |
| `src/sim/systems/sectorProgress.ts` | 833 | 10 modules, named as in `sector2Progress/`, the largest 210 |
| `src/sim/npc/hubProgression.ts` | 930 | 8 modules, the largest 285 |
| `src/sim/npc/hubRoutines.ts` | 895 | 10 modules, the largest 240 |
| `src/game/view/actors/hubNpcView.ts` | 954 | 8 modules, the largest 292 |

`src/game/hud/character/character.css` (977 lines) is a list of 12 imports from `character/styles/`, cut at its headings in the old order; the built sheet is the same byte for byte. `hud.css` follows the same pattern (7.7), and `cssFontFloor.test.ts` follows imports already.

Left out: files the game does not use (`Collex-dcke`) and files another branch has open.
