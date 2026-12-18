# Collex

**Build 105** (see [`src/build.ts`](src/build.ts)) · first playable alpha, visual polish in progress

Collex is a local, single-player, top-down science-fiction action RPG for the browser. You play Unit K-04, "The Auditor", in Sector Zero: a megacity of wet concrete and failing neon where it never stops raining, and where every ambush, vendor and lucky drop is slowly revealed to be staged for you alone.

![A fight in Tenement Row](docs/screenshots/tenement-fight.jpg)

This README describes what exists in the repository right now. It is updated with each major commit.

| Document | Purpose |
|---|---|
| [`GAME.md`](GAME.md) | game brief, quality bar, budgets |
| [`docs/design-bible.md`](docs/design-bible.md) | the owner's design text |
| [`docs/story/`](docs/story/) | synopsis, chapters, characters, motifs, style |
| [`openspec/changes/`](openspec/changes/) | specifications (three open changes) |
| [`AGENTS.md`](AGENTS.md) | rules for coding agents |

## Contents

1. [Status](#status)
2. [Gallery](#gallery)
3. [How to run](#how-to-run)
4. [Controls](#controls)
5. [The game](#the-game)
6. [Architecture](#architecture)
7. [Rendering](#rendering)
8. [Sound](#sound)
9. [Story](#story)
10. [Levels](#levels)
11. [Items and economy](#items-and-economy)
12. [Specifications and tests](#specifications-and-tests)
13. [Performance](#performance)
14. [Assets and licences](#assets-and-licences)
15. [Known gaps](#known-gaps)
16. [Build history](#build-history)

## Status

| Area | Path | State |
|---|---|---|
| Simulation (movement, combat, enemies, loot, rating, travel, saves) | `src/sim/` | playable, with the rulebook gap tests |
| Level generation, hub, reference arena | `src/sim/level/` | playable, 23 tests |
| Items and hub economy | `src/sim/items/`, `src/sim/economy/` | playable, 45 tests |
| Environment rendering | `src/game/view/level/` | second polish round done (readable light, thick paint, parallax, detailed hub stations) |
| Characters and combat effects | `src/game/view/actors/`, `src/game/view/fx/` | polished: clear-coat materials, role rims, restrained effects |
| Post stack and colour grade | `src/engine/look.ts` | working |
| Audio engine | `src/engine/audio/` | working, not yet listened to by a person |
| HUD and menus | `src/game/hud/` | working |
| Story in ink | `story/`, `src/game/story/` | written; barks, greetings and conversations with choices wired |
| Game loop, boot, test hooks | `src/game/game.ts`, `src/game/boot.ts` | working |

Last full verification (`npm run verify`) on this build: 317 unit tests, 55 browser tests, production build, 11 end-to-end tests and 3 OpenSpec changes, all passing.

## Gallery

All pictures are captured by [`scripts/gallery.mjs`](scripts/gallery.mjs) at the mid quality tier on the WebGL 2 fallback with software rendering. A real GPU on the WebGPU path adds depth of field and lens ghosts (high tier).

### The hub: Greenroom-04

![Greenroom-04](docs/screenshots/hub.jpg)

| Merchant-09 | Vending machine |
|---|---|
| ![Merchant-09's shop](docs/screenshots/hub-merchant.jpg) | ![The vending machine](docs/screenshots/hub-vending.jpg) |

| Prop Table | Gate |
|---|---|
| ![The Prop Table](docs/screenshots/hub-proptable.jpg) | ![The gate schedule](docs/screenshots/hub-gate.jpg) |

### Sectors

| Arrival | Fight | Aftermath |
|---|---|---|
| ![Tenement Row](docs/screenshots/tenement-arrival.jpg) | ![Tenement fight](docs/screenshots/tenement-fight.jpg) | ![Tenement aftermath](docs/screenshots/tenement-aftermath.jpg) |
| ![Foundry Vaults](docs/screenshots/foundry-arrival.jpg) | ![Foundry fight](docs/screenshots/foundry-fight.jpg) | ![Foundry aftermath](docs/screenshots/foundry-aftermath.jpg) |
| ![The Stacks](docs/screenshots/stacks-arrival.jpg) | ![Stacks fight](docs/screenshots/stacks-fight.jpg) | ![Stacks aftermath](docs/screenshots/stacks-aftermath.jpg) |

### The finale: Hangar-00

![The Interlocutor on the dais, the twelve actors closing in](docs/screenshots/hangar-stage.jpg)

Holding every attack for eight seconds starts the Collapse sequence, which runs in real time and ends on a black screen and a title with a single prompt.

### Fixed cameras

| Top | Low | Reference arena |
|---|---|---|
| ![Top camera](docs/screenshots/tenement-top.jpg) | ![Low camera](docs/screenshots/tenement-low.jpg) | ![Reference arena](docs/screenshots/reference-hero.jpg) |

## How to run

```bash
bash scripts/setup.sh
```

```bash
npm run dev
```

```bash
npm run verify
```

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run verify` | typecheck, lint, unit tests, browser tests, build, end-to-end tests, `openspec validate --all` |
| `npm run bench` | simulation step benchmarks |
| `npm run story:build` | lints and compiles the ink story to `public/story/collex.json` |
| `npm run assets:fetch`, `npm run assets:build` | download and optimize the assets in `assets-src/manifest.json` |
| `node scripts/gallery.mjs mid` | recapture the gallery (needs `npm run build` and `npx vite preview --port 4173`) |

URL options:

| Option | Effect |
|---|---|
| `?scene=hub\|tenement\|foundry\|stacks\|reference` | start scene |
| `?seed=7` | world seed |
| `?quality=low\|mid\|high` | force a quality tier |
| `?forceWebGL=1` | use the WebGL 2 fallback |
| `?test=1` | test mode: no wall clock, test hooks on `window.__game` |

## Controls

| Action | Keys |
|---|---|
| Move | `W` `A` `S` `D` or arrow keys; right mouse button to walk to a point |
| Attack | left mouse button, `J` |
| Dodge | `Space`, left `Shift` |
| Interact (vendors, exit) | `F`, `E` |
| Stim cartridge | `Q` |
| Inventory | `I`, `Tab` |
| Rotate camera | `Z`, `C`, or drag with the middle mouse button |
| Zoom | mouse wheel |
| Pause, close panels | `Esc` |

Bindings are data in [`src/engine/input.ts`](src/engine/input.ts).

## The game

```mermaid
flowchart LR
  T[Title] --> H[Greenroom-04 hub]
  H -->|gate| TR[Tenement Row]
  H -->|gate| FV[Foundry Vaults]
  H -->|gate| ST[The Stacks, floor 1]
  TR -->|exit| FV
  FV -->|exit, boss| H
  ST -->|exit| ST2[The Stacks, floor n+1]
  ST2 -->|pause menu| H
  TR -. death .-> D[CUT: that take is unusable]
  FV -. death .-> D
  ST2 -. death .-> D
  D -->|new take, 20 % of Scrip lost| H
```

- **Hub:** Merchant-09 (gear, stims), the Gaffer (lens gems), the Script Supervisor (cue cores, telemetry log), the vending machine (gamble), the Prop Table (scrap, calibrate), the Dubbing Booth (reroll an affix), the gate.
- **Sectors:** Tenement Row and the Foundry Vaults are generated per seed; the Stacks are endless, denser with each floor.
- **Combat:** five weapon classes with three-step combos, dodge with invulnerability frames, telegraphed enemy attacks, breakable props and red barrels.
- **Paint:** hits leave permanent paint on the floor. Paint changes movement (slide or slow).
- **Compliance and Friction:** fast, stylish kills raise Compliance; unscripted acts (breaking cameras, standing still while hunted) raise Friction. Friction makes better and stranger loot possible and makes the interface decay.

```mermaid
stateDiagram-v2
  [*] --> title
  title --> playing: START TAKE
  playing --> paused: Esc
  paused --> playing: resume
  playing --> dead: Audience Retention reaches 0
  dead --> playing: NEW TAKE (respawn in the hub)
  paused --> title: quit
```

### Enemies

| Kind | Role | Attack |
|---|---|---|
| Stand-in | crash-test extra, in packs | short arc swing |
| Runner | fast flanker | lunge |
| Drone | flying | zap projectile |
| Enforcer | heavy, armoured | slam with a circular telegraph |
| Heretic | ranged | lobbed slurry canister |
| Understudy | foundry boss | sweep, triple slam, summon |

## Architecture

One direction per frame:

```mermaid
flowchart LR
  I[Input devices] -->|actions| L[Game loop]
  L -->|step 1/60 s, 0..5 times| S[Simulation, koota ECS]
  S -->|events| L
  L --> V[Views: level, actors, effects]
  L --> A[Audio engine]
  L --> N[Narrator, ink]
  L --> H[HUD store]
  V --> P[Post pipeline]
  P --> C[Canvas]
  H --> D[HTML and CSS HUD]
  D -->|intents: commands, flow| L
```

Rules that shape the code:

- **The simulation is pure.** `src/sim` imports neither Three.js nor the DOM, uses no wall clock and no `Math.random()`. The same seed and inputs give the same run; an end-to-end test compares two fresh pages.
- **The simulation speaks through events.** Views, sound and story react to `SimEvent` values and never change game state.
- **The world is a grid.** One cell is one metre. Levels are plain data validated by a zod schema, so hand-built and generated levels are interchangeable.
- **Everything pluggable is injected.** Views, audio and the narrator are loaded by [`src/game/registry.ts`](src/game/registry.ts) with dynamic imports. A module that fails to load is reported and skipped.
- **Tuning is data.** Each system keeps its numbers in one `tuning.ts`.

```mermaid
flowchart TB
  subgraph sim[src/sim: pure]
    actions[actions.ts] --> step[step.ts]
    step --> systems[systems: player, enemies, combat, projectiles, props, paint, loot, rating, flow]
    systems --> events[events.ts]
    level[level: schema, generate, hub, validate] --> systems
    items[items: bases, affixes, tiers, drops] --> systems
    economy[economy: stock, buy, sell, calibrate, reroll, gamble] --> systems
    nav[nav.ts flow field] --> systems
  end
  subgraph engine[src/engine]
    look[look.ts post stack]
    quality[quality.ts tiers]
    audio[audio: layers, sounds, synth, spatial]
    assets[assets: manifest, loader]
    input[input.ts]
    fx[fx and materials: TSL helpers]
  end
  subgraph game[src/game]
    boot[boot.ts] --> registry[registry.ts]
    registry --> gameloop[game.ts]
    gameloop --> camera[camera.ts]
    gameloop --> hudsync[hudSync.ts]
    gameloop --> viewlevel[view/level]
    gameloop --> viewactors[view/actors and view/fx]
    gameloop --> hud[hud]
    gameloop --> story[story: director, narrator]
  end
  sim --> game
  engine --> game
```

### Test hooks

Active with `?test=1` or in development:

```ts
window.__game = { ready, error, snapshot(), step(n), frame(), setActions(a), setCamera(name), bench(frames), probe() };
```

`probe()` reports the nearest enemy and the stations, so scripts can play the game without reading internals.

## Rendering

Three.js r187 `WebGPURenderer` with TSL node materials only, and a WebGL 2 fallback.

```mermaid
flowchart LR
  scene[Scene pass] --> ao[Ambient occlusion]
  ao --> bloom[Bloom]
  bloom --> flares[Lens ghosts]
  flares --> dof[Depth of field]
  dof --> shift[Colour-channel split]
  shift --> grain[Film grain]
  grain --> grade[Colour grade]
  grade --> vig[Vignette, flash, fade]
  vig --> fxaa[Anti-aliasing]
```

| Step | Low | Mid | High |
|---|---|---|---|
| Ambient occlusion | off | on | on |
| Bloom | off | on | on |
| Lens ghosts | off | off | on |
| Depth of field | off | off | on |
| Colour-channel split, grade, vignette | on | on | on |
| Film grain | off | on | on |
| Anti-aliasing (FXAA) | off | on | on |
| Real point lights (pooled) | 4 | 8 | 12 |
| Shadow map | 512 | 1024 | 2048 |
| Rain streaks | 600 | 1500 | 3000 |

Environment ([`src/game/view/level/`](src/game/view/level/)):

- **Light:** each room is re-graded to one key colour and at most one accent from the palette; cold low fill; night-blue fog; rare lightning, deterministic by tick.
- **Ground:** two scanned PBR sets blended with rotation and noise; damp areas, gutter puddles, rain ripples, grime toward walls, cracks; decals from a procedural atlas (hazard stripes, stencils, drains, tape marks); neon reflected as long streaks.
- **Walls:** plinths, caps, plywood backs toward the void, panel seams, lit windows, posters, pipes, conduits, vents, caged lamps, merged into few meshes.
- **Props:** 33 scanned models near the camera, code-built stand-ins farther away and at the low tier; clutter placed deterministically along walls.
- **Air:** rain, splash rings, light shafts, halos, motes, steam, haze, sparks from failing fixtures.
- **Below the map:** a dim, hazy city instead of a black void.

Characters and effects ([`src/game/view/actors/`](src/game/view/actors/), [`src/game/view/fx/`](src/game/view/fx/)):

- Each skinned character is merged into one draw call and re-materialed in TSL.
- A state-to-clip table drives animation; attack clips are time-warped so the impact frame lands on the simulation's strike step.
- Far characters are drawn as impostors; shadow casters are capped per tier.
- Effects: telegraph decals, swing trails, sparks and paint droplets, shock rings, muzzle lights, foam dissolve on death, loot beams, dodge afterimages.

On helper libraries: `AGENTS.md` allows only `three/webgpu`, `three/tsl` and `three/addons/*` in renderer code. React-based helper collections are therefore not installed; the effects they are known for (sparkles, reflective floors, light shafts, float, trails) are written here as TSL nodes.

## Sound

No music: the owner supplies it later. Everything else is synthesized at run time.

```mermaid
flowchart LR
  layers[45 ambience layers] --> amb[Ambience bus]
  lights[6 light hum voices, follow flicker] --> amb
  events[82 effects, panned and attenuated] --> fx[Effects bus]
  amb --> hall[Hall reverb 4.2 s]
  amb --> room[Room reverb 0.55 s]
  fx --> hall
  fx --> delay[Two delay lines 430 and 510 ms]
  hall --> master[Master]
  room --> master
  delay --> master
  amb --> master
  fx --> master
  master --> limiter[Limiter] --> out[Output]
```

- Layers are data: noise beds, drones, FM tones and grains, weighted per zone (street, alley, tenement, foundry, vault, flooded, breakroom, shaft) and by depth, combat, Compliance and Friction. At most 18 run at once.
- Reverb and delay levels cross-fade per zone.
- Lights can be heard: hum follows the same flicker function the renderer uses.

Measured offline (peak, through the limiter):

```mermaid
xychart-beta
  title "Summed ambience peak per zone (dBFS, lower is quieter)"
  x-axis [street, alley, tenement, foundry, vault, flooded, breakroom, shaft]
  y-axis "dBFS" -22 --> -14
  bar [-18.3, -18.9, -17.6, -19.5, -16.6, -19.7, -18.7, -17.3]
```

The reference hit effect peaks at -6.5 dBFS, about 10 dB above the loudest ambience. 40 loud effects at once peaked at -0.4 dBFS without clipping. No person has listened to the result yet.

## Story

Seventeen chapters, written in ink ([`story/`](story/), about 3,000 lines, 1,210 tagged lines), told out of their lived order: slow, quiet stage directions cut against fast, talkative scenes. The compiled story is `public/story/collex.json`.

| Told | Lived | Title | Arrives as |
|---|---|---|---|
| 1 | 5 | Take Forty-One | take, in any sector |
| 2 | 7 | The Fourth Coffee | talk at Merchant-09 |
| 3 | 8 | Approved Uprising | broadcast |
| 4 | 3 | Residential Unit 4-K | take |
| 5 | 1 | Umbrella Margins | broadcast |
| 6 | 2 | Casting Call | talk at the Script Supervisor |
| 7 | 9 | The Correct Way to Fall Down | talk at the Gaffer |
| 8 | 10 | Blueprints of a Bedroom | scene |
| 9 | 4 | Four Oh Four | take |
| 10 | 12 | Good Take | scene |
| 11 | 6 | Returned to Inventory | talk at the Prop Table |
| 12 | 11 | Retention | talk at the Dubbing Booth |
| 13 | 13 | Stage Marks | scene |
| 14 | 14 | The Pages Rewrite Themselves | talk at the Script Supervisor |
| 15 | 15 | Twelve Clipboards | talk at the gate |
| 16 | 16 | Turn Off the Rain | finale |
| 17 | 17 | Renewed for Another Season | epilogue |

- Chapters unlock from play: sectors cleared, deaths, depth, kills, Compliance, Friction and trust earned at each vendor.
- Four endings: one obedient (`renewal`) and three refusals (`quiet`, `courtesy`, `audit`).
- A story director turns simulation events into rate-limited lines (one per 6 seconds unless urgent), deterministically per seed.

## Levels

```mermaid
flowchart LR
  seed[Seed, theme, depth] --> split[Split the map into areas]
  split --> rooms[One room per area]
  rooms --> tree[Connect neighbours as a tree]
  tree --> path[Start and exit at the ends of a long path]
  path --> loops[Add loop links]
  loops --> anchors[Stamp 2 to 4 hand-drawn anchor rooms]
  anchors --> dress[Props, lights, enemy packs]
  dress --> validate{Validator}
  validate -->|ok| level[Level]
  validate -->|fail| retry[Derive a new seed and retry]
  retry --> split
```

Counts for seed 7:

| Level | Grid | Rooms | Spawns (packs) | Props | Lights |
|---|---|---|---|---|---|
| Hub | 40 x 30 | 4 | 0 | 135 | 19 |
| Tenement Row | 72 x 72 | 45 | 80 (16) | 304 | 80 |
| Foundry Vaults | 80 x 80 | 31 | 86 (15) | 413 | 92 |
| The Stacks, floor 1 | 60 x 60 | 27 | 58 (12) | 207 | 54 |
| The Stacks, floor 6 | 80 x 80 | 44 | 105 (17) | 380 | 99 |

Generation takes 1.6 to 3.7 ms per sector on average in Node. A property test checks 200 seeds per theme against the validator.

## Items and economy

| Tier | Name | Colour |
|---|---|---|
| 1 | Issue Gear | white |
| 2 | Field-Modified | blue |
| 3 | Contraband | yellow |
| 4 | Auteur Relic | orange |
| 5 | Director's Cut (frame with sockets) | crimson |
| 6 | Unredacted (needs Friction) | prismatic |

```mermaid
pie showData
  title Base tier weights of a drop (no Friction, normal enemy)
  "Tier 1" : 60
  "Tier 2" : 28
  "Tier 3" : 9
  "Tier 4" : 2.5
  "Tier 5" : 0.8
```

Base weapon damage at tier 1:

```mermaid
xychart-beta
  title "Weapon base damage by level"
  x-axis [halberd, baton, shotgun, rifle, proptool]
  y-axis "Damage" 0 --> 80
  bar [24, 9, 14, 32, 11]
  bar [56, 21, 33, 75, 26]
```

The first bar of each class is level 1, the second level 10. Scaling: base x (1 + 0.15 x (level - 1)) x tier multiplier (1, 1.08, 1.18, 1.30, 1.45, 1.60). Calibration at the Prop Table adds 6 % per step to damage, armour and retention, up to +15.

Currencies: **Scrip** (shops, gamble at 60 per pull, stims at 25), **Tape & Bolts** (from scrapping; pays for calibration), **Redactions** (from Friction; pays for cue cores).

## Specifications and tests

| OpenSpec change | Content |
|---|---|
| [`first-playable-alpha`](openspec/changes/first-playable-alpha/) | proposal, design, 9 capability specs, tasks |
| [`gameplay-rulebook`](openspec/changes/gameplay-rulebook/) | 103 requirements and 468 scenarios with worked numbers, flow diagrams, open numbers, and a table of places where specs and code disagree |
| [`story-four-acts`](openspec/changes/story-four-acts/) | 14 requirements and 53 scenarios for the story |

```mermaid
pie showData
  title Automated tests on this build (287)
  "Unit, Node (239)" : 239
  "Browser, real Chromium (40)" : 40
  "End-to-end, Playwright (8)" : 8
```

End-to-end tests: every scene boots on the WebGL 2 fallback without errors and within budget; two fresh pages with the same seed and inputs agree; the Auditor can hunt, kill, loot and paint the floor; walking up to Merchant-09 opens the shop and a stim can be bought.

## Performance

Whole-frame counters (every pass: shadows, scene, post), seed 7, WebGL 2 fallback. Limits from `GAME.md`: low 150 draw calls and 200k triangles; mid 300 and 500k.

| Scene | Low: calls / triangles | Mid: calls / triangles |
|---|---|---|
| Hub | 71 / 132k | 113 / 322k (365k with the Prop Table open) |
| Tenement Row | 62 / 80k | 103 / 139k |
| Tenement Row, fight | not measured | 129 / 276k |
| Foundry Vaults | 71 / 144k | 108 / 289k |
| Foundry Vaults, fight | not measured | 127 / 306k |
| The Stacks, floor 1 | 75 / 131k | 114 / 235k |
| Reference arena | 46 / 25k | 70 / 90k |

```mermaid
xychart-beta
  title "Triangles per frame at the mid tier (limit 500k)"
  x-axis [hub, tenement, "tenement fight", foundry, "foundry fight", stacks, reference]
  y-axis "Thousand triangles" 0 --> 500
  bar [322, 139, 276, 289, 306, 235, 90]
```

Simulation step time (`npm run bench`): 0.05 ms mean with 30 awake enemies, 0.18 ms with 120, 0.27 ms on Stacks floor 5 with every enemy awake. Frame time on real hardware has not been measured: cloud sessions have no GPU.

## Assets and licences

Every file is listed in [`assets-src/SOURCES.md`](assets-src/SOURCES.md). All are CC0. `public/assets` is 30.8 MB.

| Kind | Count | Source |
|---|---|---|
| Rigged characters and one shared animation set (51 clips) | 9 + 1 | KayKit character packs |
| Scanned props | 33 | Poly Haven |
| Surface sets with colour, normal, ORM and height | 26 | ambientCG |
| Night street environment map | 1 | Poly Haven |

Sound uses no files.

## Known gaps

- The look still needs the owner's sign-off.
- Paint under a strong lamp still washes out; reflections of the environment map on wet ground, the death dissolve and animation cross-fades are not confirmed by eye.
- Characters are small stylized figures. A more detailed rigged pack must be downloaded by the owner (see the `assets-sourcing` skill).
- The Collapse sequence has not been watched in real time by a person; its audio has not been heard.
- Remaining rulebook disagreements (field of view, Prop-Tool mechanics, Compliance bands in audio and loot beams) are listed in the rulebook's design document.
- Audio has not been listened to; the WebGPU path has not been run.
- Several fields of `GAME.md` are assumptions waiting for the owner.

## Build history

| Build | Contents |
|---|---|
| 100 | Tooling, contracts, first assets, items and economy, engine modules |
| 101 | Simulation, level generation, audio, HUD, story, level and actor views, game loop; full verification green |
| 102 | Visual polish: colour grade, room-by-room light palette, wet ground with decals, dressed walls, scanned props and richer textures, hazy city below, character gear and impostors (in progress); frame counters cover all passes; detailed README |
| 103 | Story conversation panel with choices; rulebook gaps closed (conditional affixes, Strip Paint, Re-Socket, Second Take); second environment round and character polish finished; gallery recaptured |
| 104 | Finale: Hangar-00 scene, the eight-second no-attack trigger, the real-time Collapse sequence (camera, post step, audio, HUD cursor, black hold, new-take title) |
| 105 | Finale staging (Interlocutor, standing down, flat corpses, paint lift, chorus layer, richer corridor); chapter title cards, echo lines, interface decay; boss tier multiplier, Static Debt relic, Compliance bands; detailed weapons and drones, eased attacks |
