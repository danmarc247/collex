# Collex

**Build 100** (see `src/build.ts`)

Collex is a local, single-player, top-down science-fiction action RPG for the browser. You play Unit K-04, "The Auditor", in Sector Zero: a megacity of wet concrete and failing neon where it never stops raining and where every ambush, vendor and lucky drop is slowly revealed to be staged for you alone.

This README describes what exists in the repository right now. It is updated with each major commit.

- Game brief: [`GAME.md`](GAME.md)
- Design bible (the owner's source text): [`docs/design-bible.md`](docs/design-bible.md)
- Rules for coding agents: [`AGENTS.md`](AGENTS.md)
- Current specification work: [`openspec/changes/first-playable-alpha/`](openspec/changes/first-playable-alpha/)

## Status

The project is being brought to a first playable alpha. Modules are written in parallel against shared contracts and then wired together.

| Area | Path | State |
|---|---|---|
| Tooling, tests, build | `package.json`, `vite.config.ts`, `vitest*.ts`, `playwright.config.ts` | working |
| Shared contracts | `src/sim/{actions,events,traits,sim,rng}.ts`, `src/sim/level/schema.ts`, `src/sim/items/types.ts` | written |
| Items, affixes, tiers, drops | `src/sim/items/` | written, 45 unit tests |
| Hub economy (shops, calibration, rerolls, vending machine) | `src/sim/economy/` | written, tested with the items |
| Level generation and the hub | `src/sim/level/` | in progress |
| Simulation step and systems | `src/sim/step.ts`, `src/sim/systems/` | in progress |
| Post pipeline, camera, input, flow, storage | `src/engine/look.ts`, `src/game/camera.ts`, `src/engine/input.ts`, `src/game/flow.ts`, `src/game/storage.ts` | written |
| Characters and PBR textures | `public/assets/` | 9 characters, 1 shared animation set, 8 surface sets |
| Level rendering, materials, rain | `src/game/view/level/`, `src/engine/materials/`, `src/engine/fx/` | in progress |
| Actors and combat effects | `src/game/view/actors/`, `src/game/view/fx/` | in progress |
| Audio engine and ambience | `src/engine/audio/` | in progress |
| HUD and menus | `src/game/hud/` | in progress |
| Story (ink) | `story/`, `src/game/story/` | in progress |
| Game loop and boot | `src/game/game.ts`, `src/game/boot.ts` | in progress |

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

- `setup.sh` installs the pinned packages, restores the task database and generates the OpenSpec skills.
- `npm run verify` runs typecheck, lint, unit tests, browser tests, the build, the end-to-end checks and `openspec validate --all`.
- Test boot URL: `/?test=1&seed=7&scene=<id>&forceWebGL=1`. Scene ids: `reference`, `hub`, `tenement`, `foundry`, `stacks`.

## Controls

| Action | Keys |
|---|---|
| Move | `W` `A` `S` `D` or arrow keys; right mouse button to walk to a point |
| Attack | left mouse button, `J` |
| Dodge | `Space`, left `Shift` |
| Interact | `F`, `E` |
| Stim cartridge | `Q` |
| Inventory | `I`, `Tab` |
| Rotate camera | `Z`, `C`, or drag with the middle mouse button |
| Zoom | mouse wheel |
| Pause | `Esc` |

Bindings are data in `src/engine/input.ts`.

## Architecture

One direction per frame:

1. Input devices become actions (`src/engine/input.ts`).
2. Time accumulates and the simulation runs fixed steps of 1/60 s (`src/sim/`).
3. Views copy simulation data to 3D objects (`src/game/view/`).
4. The post pipeline renders (`src/engine/look.ts`).
5. A few values are copied into the HUD store (`src/game/hud/`).

Rules that shape the code:

- **The simulation is pure.** `src/sim` imports neither Three.js nor the DOM, uses no wall clock and no `Math.random()`. The same seed and inputs give the same run.
- **The simulation speaks through events.** Sound, particles, paint and story lines react to `SimEvent` values (`src/sim/events.ts`); they never change game state.
- **The world is a grid.** One cell is one metre. Levels are plain data validated by a schema (`src/sim/level/schema.ts`), so hand-built and generated levels are interchangeable.
- **The renderer is WebGPU with a WebGL 2 fallback.** Materials and effects are written as TSL nodes only.
- **Tuning is data.** Each system keeps its numbers in one `tuning.ts`.

### Modules

| Module | What it holds |
|---|---|
| `src/sim/actions.ts` | the actions and commands a player can issue |
| `src/sim/events.ts` | everything the simulation can report |
| `src/sim/traits.ts` | ECS data (koota traits) |
| `src/sim/rng.ts` | seeded random streams |
| `src/sim/items/` | bases, affixes, tiers, generation, stat sheets, inventory, drops, tooltips |
| `src/sim/economy/` | vendor stock, buying, selling, scrapping, calibration, rerolls, sockets, gambling |
| `src/sim/level/` | level schema, templates, sector generator, hub, validation |
| `src/engine/look.ts` | tone mapping, shadows and the post stack with live controls |
| `src/engine/quality.ts` | low, mid and high quality tiers |
| `src/engine/flicker.ts` | one flicker function shared by lights and sound |
| `src/engine/assets/` | asset manifest and loaders |
| `src/game/camera.ts` | the circling top-down camera |
| `src/game/flow.ts` | title, playing, paused, dead |
| `src/game/storage.ts` | settings, save game and story state in IndexedDB |

## Visual approach

- Night scenes lit by pooled point lights: sodium amber, cyan, magenta, ultraviolet. Tubes flicker and fail on a shared, deterministic pattern.
- Wet ground: PBR surface sets with normal maps, lowered roughness in puddles, bloom on emissive signs.
- Combat leaves permanent paint on the floor in cyan, crimson and ochre.
- The effects commonly taken from React helper libraries (sparkles, reflective floors, light shafts, floating motion, trails) are rebuilt here as TSL nodes, because `AGENTS.md` allows only `three/webgpu`, `three/tsl` and `three/addons/*` in renderer code.

## Sound

- No music. The owner supplies it later.
- Ambience is synthesized in layers (rain, drips, hum, distant machinery, public address fragments) and blended per zone, with reverb and delay sends.
- Effects are synthesized and positioned around the listener.

## Assets and licences

Every asset is listed in [`assets-src/SOURCES.md`](assets-src/SOURCES.md).

- Characters and animations: KayKit character packs, CC0.
- Surface texture sets: ambientCG, CC0.

## Workflow

- **OpenSpec** (`openspec/`) holds what the game should do. Each scenario becomes at least one test.
- **Beads** (`.beads/issues.jsonl`) holds the work queue and project memory.
- **Build number** (`src/build.ts`) starts at 100 and rises after major changes.

## Build history

| Build | Contents |
|---|---|
| 100 | Tooling, contracts, assets, items and economy, engine modules |
