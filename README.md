# Collex

**Build 134** · [Play in the browser](https://danmarc247.github.io/collex/) (see [`src/build.ts`](src/build.ts) · [`DESIGN.md`](DESIGN.md) · [`MOOD.md`](MOOD.md) · [`GAMEDESIGN.md`](GAMEDESIGN.md) · [`LORE.md`](LORE.md) (full spoilers) · [`ASSETS_GALLERY.md`](ASSETS_GALLERY.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md))

**Collex** is a local, single-player, top-down science-fiction action RPG for the browser, built on Three.js WebGPU + TSL.

## Background & Setting

Welcome to **Sector Zero**—a sprawling, brutalist megastructure drenched in sodium floodlights, failing neon conduits, and a relentless nocturnal downpour.

You are **Unit K-04**, a field operative dispatched across the rain-slicked tenements, subterranean foundry vaults, and the late Sectors beyond to contain rogue synthetic factions and clear hostile anomalies. Overhead terminals broadcast automated civic directives, industrial outposts hum between deployments, and every hexagonal corridor is slick with standing water, oil, and the glowing residue of past engagements.

## Core Gameplay Loop

- **Fast Top-Down Action Combat:** Push into compact hexagonal Zones (across 6 distinct procedural macro-topologies: Maze, Prairie, Cave, Courtyard, Spoke-Ring, and Catwalk Islands), read enemy telegraphs, dodge-roll through packs, chain three-hit weapon combos, and leave bioluminescent residue across the floor. It stays for good unless **Settings** makes it wear off after 60 or 300 seconds.
- **Ailment combos** unlock at level 3 in Sector I and at any level from Sector II onward. Shock a burning enemy for Overload, ignite a poisoned enemy for Volatile Slag, or land a heavy hit on a frozen enemy for Shatter.
- **Rating vs. Entropy:**
  - **Action Combat** shows one count and a fading timer beside the fight. Chain, Surge, Rupture and Blackout mark 3, 6, 10 and 15 kills. Wreckage counts broken props and Backfire marks environmental kills. These callouts grant no bonuses. Combat text and motion settings control them.
  - **Input timing** keeps brief attack taps and remembers one aimed skill in the last eight simulation steps of recovery or recharge. A new swing, dodge, hit or binding change cancels a queued skill.
  - **Rating (Sync)** climbs with fast, relentless kill streaks—boosting loot frequency and escalating sector response.
  - **Entropy** climbs when you push past containment limits—drawing tougher elites, unlocking rare **Cipher Keys**, and opening the door to unstable endgame hardware.
- **Five Weapon Classes & Six Gear Tiers:**
  - **Weapons:** *Acoustic Sonic Hammers* (wide cleave + persistent energy arcs), *Arc-Batons* (fast combo + Static Charge bursts), *Pneumatic Shotguns* (concussive short-range knockback), *Rail Rifles* (precision damage ramping while holding still), and *Industrial Multi-Tools* (converted heavy hardware).
  - **Armor & Modules:** Headgear (optics/visors), Chest (carapace/rig), Gloves (grips), Boots (treads), and ID Lanyards.
  - **Inventory and skills** use local Blender portraits. Open the comparison's skill summary for the skills a swap adds or removes, including socket grants. Press K to see available skills and the next unlock, then choose All skills for the full list.
  - **Ground loot** shows EMPTY for an unfilled slot or a projected gain. Hover or focus a full label for changes to DPS, HP and armor. These estimates exclude conditional effects. Click to pick up the item. Comparable drops stay in a scrollable list after combat. Compact and hidden labels follow your loot filter.
  - **Progression:** Six escalating item tiers—from Standard Issue and Field-Modified hardware up to Contraband, Prototype Relics, socketable three-slot **Apex Frames** (**Optic Modules** + **Core Modules**), and unstable **Paradox Anomaly** items.
- **Outpost-04 (Hub) & Economy:**
  - Between deployments, return to **Outpost-04** (with 5 distinct Sector Hub variants).
  - Trade **Scrip**, salvage unwanted gear into **Alloy & Bolts**, and spend **Cipher Keys** across **Quartermaster-09**, **Optics Lab**, **Telemetry Archive**, **Calibration Bench** (`+1` to `+15`), **Reforge Terminal** (module recalibration), and the **Fabricator**.
- **Semi-Procedural Hex Zones:**
  - Deterministic seeded generation across **16 Regional Hex Tilesets** grouped into **5 Sectors**, viewed from a circling, zoomable top-down camera with solid opaque terrain framed by pure `#000000` architectural voids.
- **Interactive Branching Narrative:**
  - A full non-linear sci-fi story written in ink (`story/*.ink`, powered by `inkjs`) woven into terminal broadcasts, outpost conversations, and escalating telemetry.

## Equipment drop rates

A kill first rolls **whether equipment drops**. Each equipment roll then chooses **how rare it is**. A 0.70% Artifact share on an equipment roll does not mean 0.70% of ordinary kills drop Artifacts.

| Rarity | Normal unlock | Level 25 ordinary | Level 25 elite | Level 25 Foundry elite | Level 25 boss |
|---|---:|---:|---:|---:|---:|
| ⬜ Common | 1 | 47.72% | 44.90% | 33.78% | 15.00% |
| 🟩 Uncommon | 3 | 36.40% | 37.86% | 45.50% | 54.78% |
| 🟦 Rare | 6 | 9.99% | 10.39% | 12.49% | 15.03% |
| 🟪 Epic | 12 | 3.86% | 4.01% | 4.82% | 5.81% |
| 🟧 Legendary | 18 | 1.33% | 1.38% | 1.66% | 2.00% |
| 🟥 Artifact | 25 | 0.70% | 1.46% | 1.75% | 7.37% |

These are single campaign rolls at zero Friction, before extra rolls, guarantees, contracts or named trophies. The boss column describes the underlying roll. The following rules determine what actually lands.

| Eligible kill | Sector I | Sector II | Sectors III–V |
|---|---|---|---|
| Ordinary | May drop nothing | May drop nothing | May drop nothing |
| Elite | 🟩 Uncommon or better | 🟦 Rare or better | Normal tier roll when gear drops |
| Zone boss | 🟪 At least Epic | 🟧 At least one Legendary | 🟧 At least one Legendary |

A guarantee upgrades an existing low roll where possible, even before the normal unlock level. Stronger natural rolls survive. Gear stays at encounter level. A kill already paid in the same run cannot pay again after reload. Summons and extra contract enemies have separate eligibility rules.

**🟥 The first story victory over the Pale Sovereign is the only guaranteed Artifact.** In 24 simulated campaigns ending in that fight, the mean was **2.125**. Seven runs saw one, ten saw two, six saw three and one saw six. Choosing a refusal ending forfeits the story bonus.

### How much fits in the bag?

| Full clears | Items | ⬜ Common | 🟩 Uncommon | 🟦 Rare | 🟪 Epic | 🟧 Legendary | 🟥 Artifact |
|---|---:|---:|---:|---:|---:|---:|---:|
| Level 25+ average | 25.49 | 5.52 | 9.68 | 5.95 | 1.85 | 1.87 | 0.62 |
| Final boss, story victory | 3.04 | 0 | 0 | 0 | 0 | 2.00 | 1.04 |

The 168 level 25+ zone clears yielded 20–35 items each. Picking up everything filled about **64% of a 40-slot bag** on average. Two average clears would need about 51 slots. The sample counts enemy equipment only, with the finale measured separately. See [all fifteen zones, replay samples and level 30 odds](docs/engineering/campaign-payout.md).

<details>
<summary>Average equipment by zone and rarity · 24 seeds per row</summary>

Each seed starts with a fresh character and clears all fifteen zones in order. The replay rows follow the campaign without equipping the ending reward. Counts include equipment left on the ground and exclude chests, vendors, crafting and optional contracts. A zero means the sample produced none. Rounding can make the columns differ slightly from the total.

| Zone | Items | ⬜ Common | 🟩 Uncommon | 🟦 Rare | 🟪 Epic | 🟧 Legendary | 🟥 Artifact |
|---|---:|---:|---:|---:|---:|---:|---:|
| Corroded Noir | 25.50 | 4.46 | 20.04 | 0.00 | 1.00 | 0.00 | 0.00 |
| Subdeck Media | 35.04 | 5.21 | 28.83 | 0.00 | 1.00 | 0.00 | 0.00 |
| Cyanotype Vault | 44.62 | 6.50 | 36.25 | 0.88 | 1.00 | 0.00 | 0.00 |
| Sodium Lightbox | 27.00 | 3.12 | 0.83 | 22.04 | 0.00 | 1.00 | 0.00 |
| Ferrofluid Forge | 36.12 | 3.83 | 1.58 | 29.71 | 0.00 | 1.00 | 0.00 |
| Amber Dew | 45.67 | 4.58 | 2.04 | 36.62 | 1.42 | 1.00 | 0.00 |
| Bloom Gallery | 27.92 | 16.71 | 6.33 | 3.08 | 0.79 | 1.00 | 0.00 |
| Triptych Monolith | 36.29 | 19.88 | 10.33 | 3.92 | 1.17 | 1.00 | 0.00 |
| Polarized Prism | 45.88 | 23.00 | 15.58 | 5.12 | 1.17 | 1.00 | 0.00 |
| White Void | 28.71 | 12.71 | 9.75 | 3.79 | 1.21 | 1.25 | 0.00 |
| Schematic Vellum | 38.29 | 15.08 | 14.67 | 4.92 | 2.00 | 1.62 | 0.00 |
| Frost Monolith | 47.96 | 16.42 | 20.29 | 6.58 | 2.92 | 1.75 | 0.00 |
| Splintered Web | 29.58 | 10.46 | 10.92 | 3.71 | 1.92 | 2.42 | 0.17 |
| Astrolabe Abyss | 26.29 | 7.88 | 10.67 | 3.08 | 1.50 | 2.79 | 0.38 |
| Synaptic Cortex | 26.33 | 7.29 | 10.83 | 3.17 | 1.79 | 2.71 | 0.54 |
| Pale Sovereign | 3.04 | 0 | 0 | 0 | 0 | 2.00 | 1.04 |
| Replay · Corroded Noir | 21.83 | 0.08 | 14.29 | 3.92 | 2.42 | 0.46 | 0.67 |
| Replay · Sodium Lightbox | 25.96 | 0.79 | 1.38 | 19.83 | 1.79 | 1.58 | 0.58 |
| Replay · Triptych Monolith | 25.83 | 7.33 | 10.88 | 3.96 | 1.50 | 1.38 | 0.79 |
| Replay · Schematic Vellum | 24.96 | 7.67 | 9.71 | 3.42 | 1.96 | 1.58 | 0.62 |
| Replay · Synaptic Cortex | 27.25 | 7.58 | 10.04 | 4.29 | 1.96 | 2.58 | 0.79 |
| All level 25+ zones | 25.49 | 5.52 | 9.68 | 5.95 | 1.85 | 1.87 | 0.62 |

Sector II’s elite guarantee explains the jump in 🟦 Rare drops and the sharp fall from Amber Dew to Bloom Gallery. Sector III elites resume rolling normally.

</details>

### Equipment chance per kill

For ordinary enemies on campaign floors outside the Foundry, use the enemy's base chance and the current Rating.

```text
gear chance = min(1, base × (1 + max(0, Rating) / 200)) × floor factor
```

| Enemy | Base | Sector I at Rating 0, below level 25 | Level 25+ at Rating 0 |
|---|---:|---:|---:|
| Stand-in | 8% | 0.36% | 0.048% |
| Runner | 10% | 0.45% | 0.060% |
| Drone | 12% | 0.54% | 0.072% |
| Enforcer | 20% | 0.90% | 0.120% |
| Heretic | 30% | 1.35% | 0.180% |

- Below level 25, the factor is 0.045 in Sector I and from zone level 13 onward. In Sector II the ordinary Foundry profile rolls 28% inside a 0.021 factor, giving **0.588%**. Rating does not enter that profile.
- At level 25+ the factor becomes 0.006 at floor entry, including replays. The ordinary Foundry chance becomes **0.168%**. An eligible elite gets one roll except in Sectors III–V at level 25+, where its chance is `min(1, 23 / floor count / max(1, elites on this floor))`.
- Heretics keep the better of two tier rolls. For an Artifact share `p`, their chance per gear drop is `1 − (1 − p)²`. A level 25 ordinary runner at Rating 0 and zero Friction has a per-kill Artifact chance of `0.0006 × 0.007 = 0.0000042`, or **0.00042%**.

### Rarity formula

The character's level determines the base shares. Below a tier's unlock its share is zero. Between unlock and peak, use the following curve with percentages in the table converted to fractions.

```text
progress = ln(1 + curvature × (level − unlock)) / ln(1 + curvature × (peak − unlock))
share    = start + (end − start) × clamp(progress, 0, 1)
```

| Tier | Unlock | Peak | Start | End | Curvature |
|---|---:|---:|---:|---:|---:|
| 🟩 Uncommon | 3 | 22 | 1.2% | 34% | 0.003 |
| 🟦 Rare | 6 | 30 | 1% | 11% | 0.25 |
| 🟪 Epic | 12 | 30 | 0.4% | 4.5% | 0.22 |
| 🟧 Legendary | 18 | 30 | 0.15% | 1.8% | 0.2 |
| 🟥 Artifact, campaign kills | 25 | 30 | 0.7% | 0.9% | 0.18 |

Uncommon loses 1.4 percentage points at levels 13 and 15 and 2.8 at 14. After level 22 it grows linearly to 38% at 27. The general Artifact curve outside campaign kills starts at 0.04% and peaks at 0.45%.

```text
rank multiplier = 1 ordinary, 1.04 campaign elite, 1.25 Foundry elite, 2.8 boss
weight          = share × rank multiplier
Artifact weight = weight × (1 + 0.015 × Friction) × (1 ordinary, 2 elite, 7 boss)
scale           = min(1, 0.85 / sum of non-Common weights)
tier chance     = weight × scale
Common chance   = 1 − sum of final non-Common chances
```

Campaign kills use a floor multiplier of 1. For sources that pass a floor index to the general rarity calculator, multiply each non-Common weight by `1 + 0.1 × max(0, floor index − 1)` before scaling. If all weights are zero, Common has 100%. Dry-spell protection stops at 🟧 Legendary. The thresholds are 60, 100, 200 and 400 eligible misses for Uncommon through Legendary.

**Pale Sovereign** rolls the normal boss table on each defeat. The first story victory adds exactly one 🟥 Artifact and one 🟧 Legendary to that roll. The normal boss guarantee still applies, so the minimum is one Artifact and two Legendaries. A naturally rolled Artifact survives. Uncollected gear follows the normal recovery shelf rules on save or exit. In free roam the fight starts directly, with no refusal choice and no extra pair, even after a refusal ending.

```text
story victory = ordinary boss payout + 1 Legendary + 1 Artifact
free roam     = ordinary boss payout
```

The implementation lives in [enemy tables](src/sim/items/tuning.ts), [campaign factors](src/sim/systems/campaignXp.ts), [tier weights](src/sim/items/dynamicRarityScaling.ts), [kill guarantees](src/sim/systems/killRolls.ts) and [finale rolls](src/sim/enemies/act5CollapseRoster/rewards.ts).

## Controls

| Action | Input |
|---|---|
| Move / Attack target / Interact | Left mouse button or `U` (tap or hold at the cursor) |
| Stand and attack | Right mouse button, `Shift + LMB`, or `J` |
| Directional move | `W` `A` `S` `D` or arrow keys |
| Dodge roll | `Space` |
| Interact | `F` or `E` |
| Skills | `1` to `4` |
| Stim cartridge | `Q` |
| Inventory & stat sheet | `I` or `C`, gamepad Back |
| Skill loadout | `K`, right stick click |
| Local Fog-of-War Hex Map | `M`, D-pad up |
| World Sector Atlas | `N`, D-pad down |
| Field Guide | `H` |
| Debug Sandbox & Library Graph (hidden) | Tap `0` three times quickly, then `0` or `F9` |
| Toggle campaign autoplay (Debug unlocked) | `9` during play, including with the menu closed |
| Orbit camera | `Z` / `X` or middle-mouse drag |
| Zoom | Mouse wheel |
| Pause / close panel | `Esc` |

Change panel bindings in Settings → Controls. While a panel is open, the D-pad moves focus.

## How to Run

```bash
npm run bootstrap       # restore locked tooling and check this checkout
npm run health          # repeat checks without reinstalling
npm run security:check  # known vulnerabilities, package signatures, telemetry settings
npm run dev             # start Vite dev server (http://localhost:5173/)
npm run build           # production build
npm run verify          # typecheck, lint, unit, browser, build, e2e, openspec
```

On a large machine, `COLLEX_E2E_WORKERS=3 npm run verify` runs independent Playwright files in parallel. The default and hardware timing runs use one worker.

- **Scene URLs:** `/?scene=tenement`, `/?scene=foundry`, `/?scene=stacks`, `/?scene=hub`, `/?scene=reference`
- **Deterministic test mode:** `/?test=1&seed=7&scene=<id>&forceWebGL=1`

**Debug quick start permanently overwrites slot 1.** Choose **DEBUG · OVERWRITE SLOT 1** on the title screen to start in Outpost I with a level 1 Vanguard Breacher and no equipment. The other five slots stay intact.

In **Sandbox**, select a level in a class row to replace the equipped gear and active skills. The bag stays untouched. The four action slots use your configured keys. Empty slots indicate that the build has fewer than four distinct skills. Use **+1**, **+5**, **+10** or **MAX** to grant levels while keeping gear. Campaign jumps keep the current character. The dialogue room and other review links open separate, save-free sessions.

[View the quick setup controls](docs/engineering/media/debug-quick-start.png)

Debug starts hidden. Tap **0** three times quickly to reveal it. From then on, **0**, **F9** or the **DBG** button opens and closes it during play. Choose **REVIEW** and **JUMP**. Each check opens a temporary character in a new tab. Direct links such as `?review=talk` work too. Automated test mode hides Debug.

Production builds exclude Beads, OpenSpec drafts and Ink source. Use `npm run dev` for live project data in the debug tabs. `DEVDATA_SNAPSHOT=1 npm run build` embeds private project data for internal
review only. Never publish that output.

### Measuring startup downloads

The production title walkthrough records cumulative browser transfers at the roster, when the first zone becomes playable, and after another 1.5 seconds of rendered gameplay. Look for `Cold start download` in the E2E log. Each JSON attachment includes the document and completed resources, counts repeat transfers, and separates cache hits and unmeasurable responses. Browser transfer sizes include estimated overhead and depend on the server’s compression. The asset manifest alone cannot establish the first-view download.

Build 116 on 26 December 2026 transferred 8.40 MB through the first playable frame on WebGPU and 4.72 MB on WebGL 2, including the title. These were cold visits to Vite preview in Brave on Windows with an RTX 5090, seed 7, a new character, 50 Mbit/s and 20 ms latency. WebGPU used KTX2 textures. The WebGL 2 fallback used WebP. The automated test path also uses WebP, so check WebGPU in a fresh browser without `?test=1` or `forceWebGL=1`.

In the same build, the automated Chromium run with software rendering measured 2.33 MB in 74 requests at the title and another 4.93 MB through first play. Cold visits to Sectors II–V transferred 3.91–4.91 MB each, including startup. The current limits are 25 MB through the title including the two preloaded places, and 12 MB per zone or outpost with a 10 MB target. One MB equals 1,000,000 bytes. Background downloads can start at the roster, so the split varies between visits.

### Measuring combat performance

Build once with `npm run build`. On a quiet machine with a graphical session, run the hardware tests with

```bash
COLLEX_PERF=1 npm run e2e -- tests/e2e/crowd-performance.spec.ts tests/e2e/sector1Bench.spec.ts
```

Judge frame pacing and device loss in a browser on Windows, macOS or native Linux. The WSLg
graphics path [freezes by itself and stalls on HUD redraws](docs/engineering/quality-gates.md#wslg-graphics-freezes-on-23-december-2026).
On WSLg with Mesa D3D12, set `GALLIUM_DRIVER=d3d12` and select the adapter with
`MESA_D3D12_DEFAULT_ADAPTER_NAME` if needed. Check the printed renderer name.
The hardware run uses a visible browser at 640 × 360 and rejects software rendering.
Check `adaptiveScale` alongside the drawing buffer dimensions. Test mode holds the multiplier
at 1 even when the quality tier caps the pixel ratio below 1. In a live development
session, wait for `window.__game.ready` and use `(await window.__game.bench(0)).adaptiveScale`
to read the current value. Positive frame counts add simulation steps and renders alongside
the live loop, which can advance play and affect the measured scale.
A fatal renderer error stops the loop and rejects a pending benchmark. The last snapshot
remains readable for diagnosis. Discard a run if `window.__game.error` is set or
`window.__game.faults` is nonzero, even if the frame count looks complete.

Compare the 95th percentile frame interval with the 16.6 ms target and the simulation
step with 4 ms. Average FPS alone can hide hitches. Default verification uses SwiftShader
for reproducible screenshots and draw counts. Its timings cannot establish GPU performance.

## Architecture & Loaded Library Graph

Visual identity and UI styling follow [`MOOD.md`](MOOD.md) (the visual moodboard for brutalist chiaroscuro contrast and Swiss telemetry) mapped directly to authoritative design tokens in [`DESIGN.md`](DESIGN.md) (palette, typography, elevation, and motion).

Frame flow runs strictly in one direction:

1. **Input → Actions** (`src/engine/input.ts`)
2. **Pure Fixed-Step Simulation & AI** (`src/sim/`, 60 Hz ECS via `koota`, `@yantra-core/sutra`, `yuka`, seeded `pure-rand`, zero Three.js or DOM imports)
3. **In-Memory Event Bus & State Machines** (`nanoevents`, `xstate`, `zustand`, `idb-keyval`)
4. **WebGPU / TSL Renderer, Physics & VFX** (`three@0.188.0` WebGPU + TSL with automatic WebGL 2 fallback, `three-mesh-bvh`, `three.quarks`, `camera-controls`, `tsl-textures`)
5. **HTML/CSS Tactical HUD, Data Viz & Kinetic UI** (D3 modules, `gsap`, `stats-gl`, `inkjs`, `tone`, `zzfx`)

```mermaid
flowchart LR
  subgraph SIM["Pure Fixed-Step Simulation (src/sim/ — Zero Three.js / DOM)"]
    PR["pure-rand"] --> SN["simplex-noise"]
    SN --> KOOTA["koota ECS"]
    ZOD["zod"] --> KOOTA
    KOOTA --> SUTRA["@yantra-core/sutra (Rule Tree)"]
    SUTRA --> YUKA["yuka (Agents & FSM)"]
    YUKA --> KOOTA
    SCATTER["@homie-rocks/scatter"] --> KOOTA
    FLAT["flatbush"] --> KOOTA
    LORE["tracery-grammar"] --> KOOTA
  end

  subgraph BUS["State, Bus & Persistence"]
    KOOTA --> NANO["nanoevents (Event Bus)"]
    KOOTA --> XST["xstate (App Flow)"]
    KOOTA --> ZUS["zustand (HUD Store)"]
    KOOTA --> IDB["idb-keyval (Saves)"]
    INK["inkjs (Narrative)"] --> ZUS
  end

  subgraph GPU["WebGPU Renderer, Physics & VFX"]
    KOOTA --> THREE["three@0.188.0 (WebGPURenderer + TSL)"]
    THREE --> BVH["three-mesh-bvh"]
    NANO --> QUARKS["three.quarks/webgpu"]
    QUARKS --> THREE
    GSAP --> THREE
    CAMERA["camera-controls"] --> THREE
    TSL["tsl-textures"] --> THREE
    THREE --> STATS["stats-gl"]
  end

  subgraph UI["Tactical HUD, Data Viz & Audio"]
    ZUS --> D3["D3 modules (gear charts and graph)"]
    ZUS --> GSAP["gsap (Kinetic UI)"]
    NANO --> TONE["tone (Ambience)"]
    NANO --> ZZFX["zzfx (Combat SFX)"]
  end
```

### Exhaustive Loaded Runtime Libraries

Every runtime library is also inspectable live inside the in-game Debug Console (**LIBRARY LAB** tab, sourced from [`src/engine/libraryRegistry.ts`](src/engine/libraryRegistry.ts)):

| Layer | Library | Version | Role & Primary Integration |
|---|---|---|---|
| **Simulation & ECS** | `koota` | `0.6.6` | Deterministic ECS world (`src/sim/world/traits.ts`, `src/sim/world/sim.ts`) |
| **Simulation & ECS** | `zod` | `4.6.7` | Runtime validation for level grids & saves (`src/sim/level/schema.ts`) |
| **AI & Rules** | `@yantra-core/sutra` | `1.8.0` | Declarative behavior-tree tactical rule engine (`src/sim/ai/sutraRules.ts`) |
| **AI & Rules** | `yuka` | `0.7.8` | Headless autonomous vehicles, flocking & encounter coordinator (`src/sim/ai/yukaAgent.ts`) |
| **Procedural Gen** | `@homie-rocks/scatter` | `0.1.0` | Route clearance and prop spacing (`src/sim/level/scatterAdapter.ts`) |
| **Procedural Gen** | `pure-rand` | `8.4.2` | Seedable PRNG (`xoroshiro128+`) for deterministic worlds & loot (`src/sim/core/rng.ts`) |
| **Procedural Gen** | `simplex-noise` | `4.0.3` | 3-octave fBm elevation & moisture drainage banding (`src/sim/level/generate.ts`) |
| **Procedural Gen** | `rot-js` | `2.2.1` | BSD-3-Clause; hex cellular cave interiors (default cave engine), hex FOV & path helpers (`src/sim/level/rotAdapter.ts`) |
| **WebGPU & VFX** | `tsl-textures` | `3.0.6` | Procedural surface wear (`src/engine/materials/tslTextures.ts`) |
| **WebGPU & VFX** | `camera-controls` | `3.1.2` | Orbit and zoom (`src/engine/cameraRig.ts`) |
| **WebGPU & VFX** | `three` | `0.188.0` | `WebGPURenderer`, TSL node materials, dynamic PCF shadows & WebGL 2 fallback |
| **WebGPU & VFX** | `three.quarks` | `0.18.0` | WebGPU batched GPU particle bursts (`src/game/view/fx/quarks.ts`) |
| **WebGPU & VFX** | `stats-gl` | `4.2.3` | Live GPU/CPU frame telemetry overlay (`src/engine/statsOverlay.ts`) |
| **Physics & Nav** | `flatbush` | `4.10.0` | Spatial index for placement and packs (`src/sim/spatial/flatbushIndex.ts`) |
| **Physics & Nav** | `three-mesh-bvh` | `0.10.1` | Accelerated BVH raycasting & static mesh collision (`src/engine/physics/bvh.ts`) |
| **UI & Motion** | `d3-zoom` | `3.0.1` | Graph navigation (`src/game/hud/debug/d3Graph.ts`) |
| **UI & Motion** | `d3-shape` | `3.2.1` | Radar geometry (`src/game/hud/character/d3Adapter.ts`) |
| **UI & Motion** | `d3-selection` | `3.0.1` | SVG selections (`src/game/hud/character/d3Adapter.ts`) |
| **UI & Motion** | `d3-scale` | `4.0.3` | Chart scales (`src/game/hud/character/d3Adapter.ts`) |
| **UI & Motion** | `d3-interpolate` | `3.0.2` | Chart transitions (`src/game/hud/character/d3Adapter.ts`) |
| **UI & Motion** | `d3-force` | `3.0.1` | Ink graph layout (`src/game/hud/debug/d3Graph.ts`) |
| **UI & Motion** | `gsap` | `3.15.1` | Kinetic editorial typography & staggered UI choreography (`src/engine/gsapUi.ts`) |
| **UI & Motion** | `@fontsource-variable/bodoni-moda` | `6.0.2` | Titles and editorial marks, variable with optical size (`src/game/hud/fonts.css`) |
| **UI & Motion** | `@fontsource/ibm-plex-mono` | `6.0.2` | Stats, coordinates and telemetry (`src/game/hud/fonts.css`) |
| **UI & Motion** | `@fontsource/inter` | `6.0.3` | Headings, labels and buttons (`src/game/hud/fonts.css`) |
| **UI & Motion** | `@fontsource/noto-sans` | `6.0.2` | Fallback for letters the other families lack (`src/game/hud/fonts.css`) |
| **Audio & Story** | `tracery-grammar` | `2.8.4` | Lore, encounters and barks (`src/sim/lore/traceryLore.ts`) |
| **Audio & Story** | `inkjs` | `2.4.1` | Non-linear sci-fi narrative runtime (`src/game/story/index.ts`, `story/*.ink`) |
| **Audio & Story** | `tone` | `15.1.22` | 80-layer procedural environmental ambience (non-music) (`src/engine/audio/boot.ts`) |
| **Audio & Story** | `zzfx` | `1.4.0` | Zero-latency procedural combat & UI micro-SFX (`src/engine/audio/boot.ts`) |
| **State & Bus** | `xstate` | `5.33.5` | App-level state machine (`title` → `playing` → `paused` → `dead`) |
| **State & Bus** | `zustand` | `5.1.1` | Unidirectional HUD view-model store (`src/game/hud/index.ts`) |
| **State & Bus** | `nanoevents` | `10.0.0` | Zero-overhead typed in-memory event bus (`src/engine/bus.ts`) |
| **State & Bus** | `idb-keyval` | `6.3.0` | IndexedDB persistence for settings & save slots (`src/game/storage/index.ts`) |

### Sound Design

- **No generated music.** The owner supplies one `.mp3` loop per slot: main menu, hubs, zones, boss encounters, won game, refused finale and credits, 42 in all. File names: `CUSTOM_MUSIC.md`.
- 80 layered procedural ambience streams (rain, drips, fluorescent hum, distant machinery, PA fragments) blended by room zone through shared reverb and delay buses, synchronized with deterministic light flicker.
- 327 synthesized sounds via Tone.js and ZzFX, placed in space where the event happens.

## Privacy & Security

The game has no telemetry, accounts or trackers. It loads fonts, sounds and models from its own host only, and the browser tests fail on a request to any other host. Saves and settings stay in your browser.

`npm run security:check` looks for known vulnerabilities in both lockfiles, verifies package signatures and checks that the development tools report no usage. `scripts/setup.sh` turns their reporting off, and CI repeats the vulnerability check.

## Assets & Licences

Every asset and its licence is listed in [`assets-src/SOURCES.md`](assets-src/SOURCES.md). Third-party models and textures are CC0:

- **Character rigs and animation** come from the CC0 KayKit Adventures and Skeletons packs. The game dresses these rigs in original Blender meshes. Some old prop identifiers still refer to the scans they replaced.
- **Field kit** includes five weapons, fitted armor, six crew silhouettes, two versions of each of the 21 common props, light fixtures, machinery and pickups. The [Blender pipeline](scripts/blender/README.md) also builds 15 enemy kits, six bosses, three operators, 41 props and 37 landmarks.
- **Moving art** uses eight six-second silent films. A single patch of walkable glass in the Gallery shares the wall film. Reduced motion leaves the floor still. No music is included in the films.
- **PBR surface sets:** **Poly Haven** (`ph_antiskid`, `ph_metal_plate`, `ph_concrete_damaged`, `ph_concrete_tiles`, `ph_painted_concrete`, `ph_hangar_concrete`, `ph_cracked_concrete`, `ph_rusty_metal`, `ph_slate`, `ph_rough_concrete`) and **ambientCG** (`Asphalt031`, `Concrete048`, `Concrete042A`, `Metal049A`, `CorrugatedSteel007A`, `Tiles141`, `Plastic006`), CC0.
- **Made for the game:** landmarks, outpost operators, enemy parts, murals and several surfaces, built by the `scripts/forge-*.mjs` scripts (AGPL-3.0, like the code).
- **Fonts:** Bodoni Moda, Inter, IBM Plex Mono and Noto Sans (OFL-1.1).

**Code licence:** the game is licensed under the GNU Affero General Public License v3.0 ([`LICENSE`](LICENSE)), chosen by the owner on 20 Dec 2026 because it uses `@yantra-core/sutra` (AGPL-3.0). The source is this repository. One dependency, `gsap`, is free to use but not open source (its own no-charge licence); it is the owner's named exception to the open-source-only package rule.

## Build History

Numbering restarted at 101 on 23 December 2026. The current builds come first.

| Build | Date | Summary |
|---|---|---|
| 133 | 30 Dec 2026 | **One loading circle, and everything ready before the title.** A torn, glitching circle replaces both progress bars. The first place, its figures and sounds are loaded and drawn once behind it, so a new character is in play about 2.6 s after the click instead of 9.6 s; the title itself comes later than before. The first corridor loads nothing late. The camera turns in from slightly above on every entry, the map shows more, and the streak counter is a printed block that is never cut off. 17 bosses have an entrance, two bosses, the hero, the station devices, landmarks and all Legendary and Artifact weapons are rebuilt, furniture breaks into its parts, and item tiers follow strict budgets. Warnings stay clear of a loud fight: the rest steps back in their pitch. The outpost teaches one tool per return, and characters that already play keep theirs. |
| 132 | 30 Dec 2026 | **Level 1 starts with one plain weapon.** The level 1 test characters of the Debug console carry nothing but a Common weapon of their class without affixes; before, they had no weapon at all. New characters keep starting with an empty bag and a plain Rebar Hammer. The bench of Outposts III and V names Dr. Maren Solis, who works there. |
| 131 | 30 Dec 2026 | **New floor paint, calmer neon and moving menus.** Paint on the floor keeps a sharp edge on every level size, runs along the blow and dries in 18 seconds. Furniture in the white Zones is chalk, nickel and ink, and each Zone keeps to two neon hues. Wet floors mirror lamps softly. Every menu comes from its own edge, the selection frame travels and changed values count. Also new: Outpost repairs, Relay partners, rogue inspectors, chassis trials, four relics with a real price, a replay board with contracts, and a preview of each result at the workbench. Sector I enemies have new bodies with layered plates and one hot lens. Items say what they are, and Artifacts carry names from the story. **Fixed:** the service stations start their story chapters again, so a new character can reach the ending. |
| 130 | 30 Dec 2026 | **Ailment combos open at level 3.** |
| 129 | 30 Dec 2026 | Action Combat callouts, buffered attacks and skills, gear portraits, skill comparisons and a shorter skill list. Reworked Blender furniture, leaking coolant returns, jointed crew, directional recoil and world-anchored rain. Improved collision recovery and target selection. |
| 128 | 30 Dec 2026 | New Outpost-04 ticket terminal, light volumes, recessed wall joints and concrete apertures in the finale. Flat floor tiles now use four triangles each. Low and Minimal use lighter versions of all 42 furniture and debris models, 15 enemy kits and 15 combat devices. |
| 127 | 30 Dec 2026 | The tutorial exit, guard arrows and trapped offers use machined signal markers. |
| 126 | 30 Dec 2026 | New elite markings, open shield cages, phase strips and fractured death effects share the existing combat batches. |
| 125 | 30 Dec 2026 | Wall relief follows the scanned surface at its authored scale, aligning highlights with seams and chips. |
| 124 | 30 Dec 2026 | **Suspension.** The title sculpture uses one indexed Blender mesh. Its wires stay attached as it moves. Reduced motion holds it still. |
| 123 | 30 Dec 2026 | **Field equipment and silent installations.** K-04, crew, enemies and bosses wear new Blender models. Furniture varies across rooms. Eight silent loops play in the five hubs and selected combat zones. Reduced motion keeps the still murals. |
| 122 | 30 Dec 2026 | **Shorter conversations and quieter menus.** Read dialogue in smaller pages. Pick replies with 1–3 and use 4 for more. Open one vendor service at a time, with three items before Show all. Between fights, a nearby pack can approach while you travel. |
| 121 | 29 Dec 2026 | **Fewer gear drops.** Campaign elites carry one item. Regular enemies drop gear sparingly, with a larger allowance from Zone 7 onward and in scaled replays. Boss rewards and material budgets stay intact. |
| 120 | 27 Dec 2026 | **Compare gear on the ground.** Full labels show empty slots or a stat gain. Hover or focus to see DPS, health and armor tradeoffs. High tiers and useful drops have priority in crowded fights. |
| 119 | 27 Dec 2026 | **No more stalled chases around long walls.** Awake enemies can follow longer paths. With five or fewer left, a short dashed line on the corner radar leads through explored rooms to the nearest reachable enemy. A manual pin takes priority. Burst kills now append to one reward record per floor. |
| 118 | 27 Dec 2026 | **Shorter combat routes.** Follow a continuous sweep through compact rooms. The final five enemies hunt you down and a gate opens near the last fight. One ordinary boss drop favors missing or outdated gear, counting both your bag and equipped items. Pack density rises on the next floor after levels 5 and 10. Hex corners no longer snap the player backward. Use U and J for left and right click. The radar shows nearby enemies and the tactical map keeps them hidden. Clear all 15 zones to reach level 27, replay any scaled zone to level 30 and return to Ludo at Outpost V for the finale. |
| 117 | 26 Dec 2026 | **Action bar after travel.** Renamed the combat controls so browser ad filters no longer hide attacks, dodge, skill slots 1–4 and K while leaving health and energy visible. |
| 116 | 26 Dec 2026 | **Smoother flyby and smaller first download.** The floor and round minimap are ready before the opening camera move. Combat scanlines use a small repeating mask. Props now download only the texture channels they use, saving 6.04 MB on WebGPU in the prologue. |
| 115 | 26 Dec 2026 | **Fixes and smoother boss fights.** Shooting could crash the simulation after moving from a level with more than 256 props to another one. The stash showed old values after a calibration. The first boss to notice the player cost up to 17 ms in one step and now stays under the 4 ms budget. Every trip kept 13 to 25 old meshes in memory, about 1.4 MB. A panel that cannot load no longer asks again on every update. The warning about flashing lights is gone; *Reduce flashing* stays in the settings. Also in this build, from 25 and 26 December: in-game Field Guide (`H`), input replay, stress test room, compressed textures and props, batched crowds and props, level generation in a worker, wider pause menu, hidden Debug key (`0`) |
| 114 | 24 Dec 2026 | No freeze in the first fight, cheaper damage numbers and enemy steps |
| 113 | 24 Dec 2026 | Restores the production hounds, remappable panel keys, less combat work |
| 112 | 24 Dec 2026 | Item flavour text returns, recent story lines on the pause screen |
| 111 | 24 Dec 2026 | Game speed, pause behind panels, attack that stays on and aim assist in the Gameplay settings |
| 110 | 24 Dec 2026 | `LB` opens skills without dodging, the game pauses without focus, contrast preference |
| 109 | 24 Dec 2026 | The game no longer writes simulation state directly |
| 108 | 24 Dec 2026 | Half the shader programs, 1.4 MB less to download, recovery from a lost graphics device |
| 107 | 24 Dec 2026 | 2,500 rewritten lines of dialogue |
| 106 | 24 Dec 2026 | Big fights cost half the simulation time, saves and story are written together |
| 105 | 24 Dec 2026 | Calm settings reach every flash and sound, GPU memory is freed with its place |
| 104 | 24 Dec 2026 | Shaders stay compiled between places, aiming without a mouse |
| 103 | 24 Dec 2026 | The next contact stands in a stage spotlight |
| 102 | 24 Dec 2026 | Windows opened by a mouse press no longer close on release |
| 101 | 24 Dec 2026 | Key hints, calm lights, fixes to audio, bosses and turrets |

### First numbering, up to 23 December 2026

These rows describe the game as it was then. Later builds replaced some of it.

| Build | Summary |
|---|---|
| 100 | Tooling, contracts, initial assets, items & hub economy, engine modules |
| 101 | All modules registered (level view, actors view, 45-layer audio, 4-act ink story), full verification green |
| 102 | ARPG LMB move/attack/interact controls, 3D ground cursor, GPU/shader optimizations, industrial HUD design system, enemy HP & boss bars, action hotbar, undercity megacity depth, real-time Collapse pipeline, upgraded ambientCG PBR textures & KayKit sci-fi/urban prop GLBs |
| 103 | Zero-slide ARPG movement tuning (2-step accel/decel, 42 rad/s turn, recovery move-cancel / orb-walking, cursor-aimed dodge dash, zero-lurch camera lock) and spoiler-free README |
| 104 | Non-orthogonal industrial noir hexagonal floor paving & chamfered wall architecture, hexagonal undercity monoliths, flickering wall neon conduits, 2D raymarched room light occlusion (no light bleed through walls), un-stickable 4-pass collision, and full Gamepad/Controller twin-stick support |
| 105 | Full hexagonal tiling engine rebuild: true odd-r pointy-top hex coordinate system (`src/sim/core/hex.ts`), 6-neighbour hex flow-field navigation, exact circle-vs-hexagon collision, 6-sided extruded hex wall prisms & hex floor meshes, hex-aligned floor masks & paint layers, true hexagonal minimap, and hybrid static hubs/anchors + procedurally generated hexagonal chambers |
| 106 | Complete Swiss monochrome design system (`Inter`, `IBM Plex Mono`, `Newsreader`, 1px circular `N/E/S/W` vector radar, diagonal charcoal modal panels + waveform glyphs), live 3D animated Splintered-Web title sculpture, 16 regional hex tilesets + Hub grouped into 5 Installments & Zones (`GAMEDESIGN.md`, `?tileset=<id>` override), and stepped brutalist terraced hex walls |
| 107 | Matched character & enemy visual overhaul (monochrome veiled K-04, real-time GPU horizontal slice-shear hostile figures, elite calligraphic filigree contours, translucent Fresnel medusa drones with 1px crimson tracking frames), expressionist mixed-media combat paint scrapes, regional light color-grading & high-key white exposure control, curated architectural focal-panel projection walls, and cinematic Zone Entry Fly-By camera swoop |
| 108 | 5-Level Visual Detail system (`Minimal (Shaders Off)` → `Low` → `Medium` → `High` → `Ultra High` default) in Settings for strict performance scaling, plus 5 distinct Hub Sanctuary variants (one per Installment: Projection, Sodium, Optic, Bleached, Collapse) |
| 109 | Complete 5-tier per-tileset enemy ecology registry across all 16 regional Zone tilesets (`src/sim/enemies/ecology.ts`), symmetrical chrome-white Rorschach horned boss crowns (`2.45x` scale), orbiting calligraphic filigree elite shards (`1.52x` scale), and swirling concentric grainy portal vortex shader on Hub Gates & Zone Exits |
| 110 | In-game WIP Debug & World Atlas Inspector (`[DBG]` / `F9`) with live telemetry, all 16 Zone tilesets + 5 Hub variants with palette swatches & one-click jumps, 5-tier enemy ecology browser, texture/shader status (`LIVE` / `COMING SOON`), and a file picker to audition the owner's `.mp3` loops (`src/engine/audio/musicPlayer.ts`) |
| 111 | Abstract Swiss-telemetry boot loader (`src/game/hud/introLoader.ts`) with animated dot-matrix, barcode histogram, hex dump, oscilloscope wave, and rotating hex radar that smoothly fades into the live 3D Splintered-Web title screen |
| 112 | Bespoke couture-sci-fi Unit K-04 hero mesh (`src/game/view/actors/heroMesh.ts` — gloss-white bubble-visor helmet with Sputnik wire antennae, matte-black sculpted carapace with crimson shoulder pauldron, split crimson-lined coat-tails, contrasting white armored legs) mounted onto the live 41-bone animated rig, plus full industrial sci-fi weapon overhaul (Acoustic Sonic Hammer, zero medieval blades) |
| 113 | Generative moiré silk-ribbon & astrolabe boot loader (`ref-10`, `ref-25`, `ref-34`), refined artful `Cormorant Garamond` light serif `COLLEX` title typography, and K-04 limb bone alignment polish |
| 114 | Tab-toggled Debug Sandbox Console, logarithmic rotating intro, staged title reveal, and `ref-72` to `ref-76` updates |
| 115 | Preload hang fix, solid void borders (`ref-77`), 6 to 12 times larger macro hex maps with 6 layouts, Bodoni Moda logo, enemy chain-pull, HMR hot-swap and a performance pass |
| 116 | Adds Rapier 3D physics, three-mesh-bvh, three-pathfinding, three.quarks/webgpu, `@takram/three-atmosphere/webgpu` (removed again in Build 119), `@pixiv/three-vrm`, stats-gl and a nanoevents bus |
| 117 | Renderer rebuild with native Retina pixel ratio, ACESFilmic tone mapping, true `#000000` voids, no wall or fog transparency, and a faster loader |
| 118 | Removes movie, cut and take references and early-unreality hints, moving the UI to a sci-fi theme with Outpost-04 and an updated README |
| 119 | Removes the incompatible `@takram/three-atmosphere/webgpu` package, which crashed on r187, and adds a native WebGPU daylight atmosphere |
| 120 | Merges `ref-78` telemetry broadcast and `ref-79` chamfered dual-tone UI design system, plus a 60-tick radar dial |
| 121 | Removes the noisy floor and wall shaders, replaces the medieval KayKit meshes with a minimal dark sci-fi chassis, and adds a hairline reticle |
| 122 | Full five-Sector Ink story rewrite in pure sci-fi terms, with the story tests passing (73 of 73) |
| 123 | Three.js performance pass from Codrops patterns: shared enemy geometry and materials, static matrix freeze and shadow culling; subtle menu micro-glitch and pixelated Zone transitions |
| 124 | Six-tier ARPG rarities (Common White to Artifact Red), character XP and leveling from 1 to 99, fixed-level items that do not scale, and salvage scaling |
| 125 | Higher enemy density, 190 to 480 enemies per Zone in packs of 6 to 16 |
| 126 | Arrow-key menu navigation and neon focus rails for menus |
| 127 | Three-octave fBm Simplex elevation and moisture-based drainage biome banding across macro hex maps |
| 128 | Fog-of-war hex minimap, translucent full-map overlay toggled with `[M]`, and a field-of-view cone with an exit beacon |
| 129 | Combat pass with streak attack-speed momentum, critical and elite shockwave splash, a wider loot magnet and a snappier dodge, plus a labyrinthos adapter |
| 130 | Adds a motion.dev (`motion@15.0.3`) adapter for HUD and Three.js animations |
| 131 | Adds an animejs (`animejs@5.1.0`) adapter for Three.js character secondary motion: hit squash-and-stretch and spawn pop |
| 132 | Six Poly Haven CC0 prop GLBs in WebP and meshopt, instanced, plus Lygia-inspired architectural datum trim |
| 133 | Four Poly Haven CC0 1K PBR normal-mapped texture sets, with per-tileset wall PBR selection and normal mapping |
| 134 | GSAP kinetic UI, D3 avatar and radar, World Map on `[N]`, adapter files for Sutra, Yuka and Kompute, chiaroscuro lighting, K-04 three-material PBR, enemy silhouettes, Library Graph and power-assert tests |
| 135 | Verification pass, all of `npm run verify` green again: **per-frame prop instance culling** (`src/game/view/level/props/propsView.ts` — each prop kind's `InstancedMesh` now draws only the props inside the camera frustum or within the key light's shadow reach, instead of every prop of the sector in both the colour and the shadow pass; Foundry Vaults at Ultra went from **5.6 M to about 0.6–0.7 M triangles per frame**, Tenement Row from 5.4 M to 0.3 M), Poly Haven crate and road barrier rebuilt to the 3k-triangle prop budget of `GAME.md` (`scripts/fetch-polyhaven-props.mjs` now reuses local raw files, simplifies each model until it fits and reports the ones that do not), actors view GPU leak closed (K-04 hero mesh and shared enemy chassis geometries/materials are now disposed with the view), Sutra rule table tidied, lint errors cleared, and stale HUD / level-view browser tests brought in line with the Build 118 sci-fi labels, the Build 124 tier names and the fog-free noir void |
| 136 | **Enemies think, crowd by rule and animate smoothly.** Live tactics: a Sutra rule tree and Yuka steering drive enemies in the simulation (`src/sim/systems/tactics.ts`). Placement by rule from each tileset's own roster on a rising density curve, 245 to 600 enemies a sector (`src/sim/level/placement.ts`). Cave interiors, now carved by rot.js on true hex neighbours (`src/sim/level/rotAdapter.ts`), replacing the AGPL Labyrinthos generator as the default. Crowd animation runs every frame for on-screen characters instead of every fourth. Wall tops are pure void black. Character level and XP are saved (save version 2). Growth formulas on one set of pure curves (`src/sim/core/curves.ts`). Debug view with a Beads board, OpenSpec tree, ink story graph, three.js Inspector and a runnable sample per library. Two over-budget props replaced and six added from Poly Haven. 25 as-built OpenSpec specs, `ARCHITECTURE.md` with 13 diagrams and an enforced module-boundary test, beads-plan bridge between OpenSpec tasks and Beads (`npm run plan`), a multi-agent skill, an optimisation checklist, 190 new tests, and a stable build of the last commit on port 4173 (`scripts/build-stable.sh`). |
| 137 | **Hero rebuild, smooth 60fps pipeline, Poly Haven dark floors, fog-of-war minimap, 3D combat text, and design system.** Unit K-04 rebuilt on the real 41-bone skeleton with industrial weapons (`src/game/view/actors/heroMesh.ts`); smooth-frame pass (FXAA on low/mid, boot tier selection, adaptive resolution, proximity actor culling, and two-path `look.ts` post-processing); fog-of-war hex minimap with zoom/pan overlay and character telemetry screen; WebGPU-native 3D floating combat text with Settings toggle; 8 Poly Haven CC0 1K floor texture sets wired per tileset (`TILESET_FLOOR` in `src/game/view/level/floor/floorSurfaces.ts`) with chiaroscuro albedo normalization; [`DESIGN.md`](DESIGN.md) design tokens and [`MOOD.md`](MOOD.md) visual moodboard; and 60fps sim & sector-generation benchmarks in [`tests/bench/sim.bench.ts`](tests/bench/sim.bench.ts). |
| 138 | Sectors 1.5 times larger with simplex-noise macro layout (204 to 320 cells a side); library interop patches. (Summary from the commit message.) |
| 139 | Frame pacing work (adaptive refresh fix, smaller Retina fill, allocation-free HUD sync, smaller paint uploads); packaged asset set with `ASSETS_GALLERY.md` and a debug asset gallery tab; conditional affixes; CI workflow. (Summary from the commit message.) |
| 140 | OpenSpec, Beads and Superpowers bridge skills; `GAMEDESIGN`, `DESIGN` and `MOOD` documents aligned; landmarks, telegraphs, XState flow and Tracery text wired. (Summary from the commit message.) |
| 141 | **Verification pass on Build 140.** A loaded save now reopens in the hub of the Sector the player reached, not always the first (`src/sim/create.ts`); boot option `depth=<n>` picks the hub Sector or stacks floor for review. The floating combat text no longer leaves a geometry in renderer memory when a level is unloaded. The stable build moved to port 4174, because the end-to-end checks own 4173. Known and open: every sector holds 600 enemies since Build 138, which fails one end-to-end check (bead `Collex-4ie`). |
| 142 | **Rulebook under test, and the sim made to follow it.** All 451 scenarios of the eight gameplay-rulebook specs now have a unit test named after them (`tests/unit/rulebook/`, unit suite 732 to 1,185 tests); 32 are expected failures that mark where spec and code still disagree (bead `Collex-nob`). Fixed from those findings: decoys last their full time and actually draw enemies, the rifle's stand-still bonus counts every step, delayed Shearing parts no longer cause a kill shockwave, and conditional affixes (vs. elites, vs. staggered, in paint, while still, after a dodge) now work. God mode and the debug sandbox actions are simulation commands applied inside `step()` (closes architecture gap 1). Each hub shows its own name; the hotbar dims DODGE at the real cost. |
| 143 | Three bugs the rulebook tests exposed are fixed: an enemy whose hit met a dodge now stays frozen as designed, the pointer registers as outside when it leaves the canvas (the aim point holds), and a loaded game keeps the saved next item id (vendor stock has its own ids). Stacks depth scaling moved onto the shared curve functions with unchanged values. Unit suite: 1,192 passing, 29 expected failures still marking open spec questions (bead `Collex-nob`). |
| 144 | Enemy crowds no longer stack: a chaser slides around a body it touches or waits behind it, so a pack wraps around the player with a queue behind (worst overlap 0.45 m before, 0.03 m now; step time unchanged). The Local Map `[M]` and the World Sector Atlas `[N]` exclude each other, and the Local Map has an `ATLAS [N]` button. A dialog reopened quickly no longer keeps its first reveal animation running, and no inline transform stays on a dialog after its reveal. The character screen shows the simulation's own damage and crit numbers (one shared source). New browser tests: floating combat text, effects memory on dispose, world atlas, kinetic UI. The finished story change is archived, so `openspec/specs/story` is the first main spec. Unit suite: 1,205 passing, 28 expected failures (bead `Collex-nob`). |
| 145 | First original artwork made for the game: 42 line icons, one for every item type (12 weapons, 15 pieces of gear, 4 lens gems, 4 cue cores, the prop brick, 6 empty-slot placeholders), drawn in one hairline language taken from the interface references. They show in inventory cells, equipment slots, vendor rows and the item tooltip in the item's tier colour; `[DBG]` → ITEM ICONS lists the whole set at three sizes. The finished `growth-curves` change is archived (`openspec/specs/growth-curves`). `npm run plan -- sync` no longer needs a second run. |
| 148 | Sectors grow with progress (owner's choice for enemy totals). Tenement Row is 170 cells a side with about 475 enemies, Foundry Vaults 180 with about 550, Stacks floor 0 186 with about 560, and every deeper Stacks floor 196 with the full 600. Before, every sector held exactly 600 and deep floors thinned out to 1.07 enemies per 100 floor cells; now density is 2.4 to 2.7 everywhere. Packs in the first quarter of a sector are back to the normal maximum (12, was up to 26), and the end-to-end check "hunt, kill, loot and paint" passes again. OpenSpec change `growing-sectors`. |
| 149 | Owner decisions of 20 Dec 2026 carried out. The game is licensed AGPL-3.0 (`LICENSE`); Labyrinthos is removed (rot.js was already the cave generator, level output unchanged); `gsap` is the one named exception to the open-source rule. The as-built specs are archived: `openspec/specs/` holds 27 capabilities describing the code. The rulebook follows the code wherever the code was changed on purpose: 26 of 28 spec-against-code disagreements are settled and their tests pass (names such as CHASSIS COHERENCE and SYNC DRIFT, scrap yields, sector sizes, save version 2, menu settle 160 ms); `GAME.md` camera ranges now include the 46 degree view. |
| 150 | A level-up now shows a ring, a sound and a line with the new level, and marks new unlocks until the character sheet was opened and closed. Struck enemies light up warm for 0.12 s, at most three times a second and six at a time, never with *Reduce flashing*. After the ending, outpost operators show a beacon while a closing talk waits and drop their story barks afterwards. *Graphics quality* offers the reload it needs, the credits link to the source code (AGPL-3.0), and the download limit is 10 MB per Zone or Outpost |
| 151 | **Passives and refusals can be seen and heard.** A deflected shot rings cold and a killing hit survived by the capacitor rings amber, each with its own sound (`passiveSounds.ts`, `passiveCue.ts`). Health, Scrip, XP and the two meters roll to their new value (`rollingText.ts`). Refused actions in the dock, atlas, gear and skill screens turn red and shake (`refuse()` in `src/game/hud/ui.ts`). Duplicate counter, shake and toast code removed. |
| 152 | Playthrough tests: all 21 template characters of the Debug console clear the Zone of their level (`npm run test:playthrough`, about 4 minutes). They showed that a new character often died at the entrance of Corroded Noir, so its first 80 m hold no enforcers and no elites now. Fonts ship with the game instead of coming from Google, and at most two story lines show at once. |
| 153 | **Level gap.** From 3 levels above the character, enemies take 40, 20, 10 and at last 5 % of its damage and hit 1.75 to 5 times as hard (`LEVEL_GAP`, `src/sim/systems/levelGap.ts`), pay 40 to 5 % of their XP, and warn at least half a second before a hit that this makes heavy. Bosses count with the level of their Zone. Up to 2 levels above nothing changes. Playthrough tests check that templates of level 1 to 20 cannot finish a Zone 5 levels ahead. |
