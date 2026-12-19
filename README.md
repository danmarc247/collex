# Collex

**Build 104** (see [`src/build.ts`](src/build.ts))

**Collex** is a local, single-player, top-down science-fiction action RPG for the browser, built on Three.js WebGPU + TSL.

## Background & Setting

Welcome to **Sector Zero**—a sprawling, brutalist concrete megacity drenched in sodium floodlights, failing neon, and a relentless nocturnal downpour where nobody seems to own an umbrella.

You are **Unit K-04 ("The Auditor")**, a field enforcer dispatched across the rain-slicked tenements, subterranean foundry vaults, and endless vertical depths of The Stacks to clear out **Unscripted Dissenters**. Overhead telescreens broadcast authorized bulletins, fluorescent breakrooms hum between runs, and every corridor is slick with standing water, oil, and the glowing residue of past engagements.

The city runs on tight margins and odd procedures. Gear drops feel suspiciously convenient. Vendors greet you like regulars on a tight schedule. The longer you stay out in the rain—and the more you stray from expected procedure—the stranger Sector Zero becomes.

## Core Gameplay Loop

- **Fast Top-Down Action Combat:** Push into rain-soaked sectors, read enemy telegraphs, dodge-roll through mobs, chain three-hit weapon combos, and leave permanent bioluminescent paint and slurry across the concrete floor.
- **Compliance vs. Friction:**
  - **Compliance (Rating)** climbs with fast, relentless kill streaks—boosting loot frequency and escalating the city's attention.
  - **Friction** climbs when you break procedure or act off-script—drawing tougher elites, unlocking rare **Redactions**, and opening the door to unstable endgame gear.
- **Five Weapon Classes & Six Gear Tiers:**
  - **Weapons:** *Rebar-Halberds* (wide cleave + persistent paint arcs), *Shock-Batons* (fast combo + Static Debt bursts), *Pneumatic Shotguns* (concussive short-range knockback), *Telephoto Rifles* (precision damage ramping while holding still), and *Prop-Tools* (converted industrial hardware).
  - **Armor & Badges:** Headgear (optics/visors), Chest (rig/outerwear), Gloves (grips), Boots (treads), and Lanyard badges.
  - **Progression:** Six escalating item tiers—from standardized Issue Gear and Field-Modified hardware up to Contraband, Auteur Relics, socketable three-slot **Director's Cut** Rig Frames (**Lens Gems** + **Cue Cores**), and corrupted **Unredacted** Paradox items.
- **Greenroom-04 (Hub) & Economy:**
  - Between runs, return to the fluorescent-lit breakroom/warehouse of **Greenroom-04**.
  - Trade **Scrip**, salvage unwanted gear into **Tape & Bolts**, and spend **Redactions** across **Merchant-09**, **The Gaffer** (Lens Gems), **The Script Supervisor** (Cue Cores & Telemetry Log), **The Prop Table** (Calibration `+1` to `+15`), **The Dubbing Booth** (affix rerolls), and **The Vending Machine** (gambling).
- **Semi-Procedural Sectors & Endless Depths:**
  - Deterministic seeded generation across **Tenement Row**, **Foundry Vaults**, and the endless descending floors of **The Stacks**, viewed from a circling, zoomable top-down camera over a towering neon undercity.
- **Four-Act Interactive Narrative:**
  - A full non-linear story written in ink (`story/*.ink`) woven into telescreen broadcasts, vendor conversations, and escalating interface telemetry.

## Controls

| Action | Input |
|---|---|
| Move / Attack target / Interact | Left mouse button (click or hold) |
| Stand and attack | Right mouse button, `Shift + LMB`, or `J` |
| Directional move | `W` `A` `S` `D` or arrow keys |
| Dodge roll | `Space` |
| Interact | `F` or `E` |
| Stim cartridge | `Q` |
| Inventory & stat sheet | `I` or `Tab` |
| Orbit camera | `Z` / `C` or middle-mouse drag |
| Zoom | Mouse wheel |
| Pause / close panel | `Esc` |

## How to Run

```bash
bash scripts/setup.sh   # install dependencies, restore task DB, build assets
npm run dev             # start Vite dev server (http://localhost:5173/)
npm run build           # production build
npm run verify          # typecheck, lint, unit, browser, build, e2e, openspec
```

- **Scene URLs:** `/?scene=tenement`, `/?scene=foundry`, `/?scene=stacks`, `/?scene=hub`, `/?scene=reference`
- **Deterministic test mode:** `/?test=1&seed=7&scene=<id>&forceWebGL=1`

## Architecture

Frame flow runs in one direction:

1. **Input → Actions** (`src/engine/input.ts`)
2. **Pure Fixed-Step Simulation** (`src/sim/`, 60 Hz ECS via `koota` + seeded `pure-rand`, zero Three.js or DOM imports)
3. **3D Views, Audio & Story Director** (`src/game/view/`, `src/engine/audio/`, `src/game/story/`)
4. **WebGPU / TSL Post Pipeline** (`src/engine/look.ts`, with automatic WebGL 2 fallback)
5. **HTML/CSS Tactical HUD** (`src/game/hud/`, `zustand` store, `xstate` flow, IndexedDB persistence)

### Sound Design

- **No music** (reserved for the owner).
- 45 layered procedural ambience streams (rain, drips, fluorescent hum, distant machinery, PA fragments) blended by room zone through shared reverb and delay buses, synchronized with deterministic light flicker.
- 82 synthesized spatial effects via Tone.js and ZzFX.

## Assets & Licences

Every asset is CC0 and tracked in [`assets-src/SOURCES.md`](assets-src/SOURCES.md):

- **Characters, animations & sci-fi/urban props:** KayKit packs (`Adventures 1.0`, `Skeletons 1.0`, `Space Base Bits 1.0`, `City Builder Bits 1.0`), CC0.
- **PBR surface sets:** ambientCG (`Asphalt031`, `Concrete048`, `Concrete042A`, `Metal049A`, `CorrugatedSteel007A`, `Tiles141`, `Chipboard004`, `Plastic006`), CC0.

## Build History

| Build | Summary |
|---|---|
| 100 | Tooling, contracts, initial assets, items & hub economy, engine modules |
| 101 | All modules registered (level view, actors view, 45-layer audio, 4-act ink story), full verification green |
| 102 | ARPG LMB move/attack/interact controls, 3D ground cursor, GPU/shader optimizations, cyberpunk HUD design system, enemy HP & boss bars, action hotbar, undercity megacity depth, real-time Collapse pipeline, upgraded ambientCG PBR textures & KayKit sci-fi/urban prop GLBs |
| 103 | Zero-slide ARPG movement tuning (2-step accel/decel, 42 rad/s turn, recovery move-cancel / orb-walking, cursor-aimed dodge dash, zero-lurch camera lock) and spoiler-free README |
| 104 | Non-orthogonal Syd Mead / Blade Runner hexagonal floor paving & chamfered wall architecture, hexagonal undercity monoliths, flickering wall neon conduits, 2D raymarched room light occlusion (no light bleed through walls), un-stickable 4-pass collision, and full Gamepad/Controller twin-stick support |
| 105 | Full hexagonal tiling engine rebuild: true odd-r pointy-top hex coordinate system (`src/sim/hex.ts`), 6-neighbour hex flow-field navigation, exact circle-vs-hexagon collision, 6-sided extruded hex wall prisms & hex floor meshes, hex-aligned floor masks & paint layers, true hexagonal minimap, and hybrid static hubs/anchors + procedurally generated hexagonal chambers |
| 106 | Complete Swiss monochrome design system (`Inter`, `IBM Plex Mono`, `Newsreader`, 1px circular `N/E/S/W` vector radar, diagonal charcoal modal panels + waveform glyphs), live 3D animated Splintered-Web title sculpture, 16 regional hex tilesets + Hub grouped into 5 Installments & Zones (`GAMEDESIGN.md`, `?tileset=<id>` override), and stepped brutalist terraced hex walls |
| 107 | Matched character & enemy visual overhaul (monochrome veiled K-04, real-time GPU horizontal slice-shear hostile figures, elite calligraphic filigree contours, translucent Fresnel medusa drones with 1px crimson tracking frames), expressionist mixed-media combat paint scrapes, regional light color-grading & high-key white exposure control, curated architectural focal-panel projection walls, and cinematic Zone Entry Fly-By camera swoop |
| 108 | 5-Level Visual Detail system (`Minimal (Shaders Off)` → `Low` → `Medium` → `High` → `Ultra High` default) in Settings for strict performance scaling, plus 5 distinct Hub Sanctuary variants (one per Installment: Projection, Sodium, Optic, Bleached, Collapse) |
| 109 | Complete 5-tier per-tileset enemy ecology registry across all 16 regional Zone tilesets (`src/sim/enemies/ecology.ts`), symmetrical chrome-white Rorschach horned boss crowns (`2.45x` scale), orbiting calligraphic filigree elite shards (`1.52x` scale), and swirling concentric grainy portal vortex shader on Hub Gates & Zone Exits |
| 110 | In-game WIP Debug & World Atlas Inspector (`[DBG]` / `F9`) with live telemetry, all 16 Zone tilesets + 5 Hub variants with palette swatches & one-click jumps, 5-tier enemy ecology browser, texture/shader status (`LIVE` / `COMING SOON`), and Web Audio seamless MP3 Loop Player (`src/engine/audio/musicPlayer.ts` + `public/music/`) ready for owner-supplied `.mp3` tracks |
| 111 | Abstract Swiss-telemetry boot loader (`src/game/hud/introLoader.ts`) with animated dot-matrix, barcode histogram, hex dump, oscilloscope wave, and rotating hex radar that smoothly fades into the live 3D Splintered-Web title screen |
| 112 | Bespoke couture-sci-fi Unit K-04 hero mesh (`src/game/view/actors/heroMesh.ts` — gloss-white bubble-visor helmet with Sputnik wire antennae, matte-black sculpted carapace with crimson shoulder pauldron, split crimson-lined coat-tails, contrasting white armored legs) mounted onto the live 41-bone animated rig, plus full industrial sci-fi weapon overhaul (Acoustic Sonic Pole-Cannon, zero medieval blades) |
| 113 | Generative moiré silk-ribbon & astrolabe boot loader (`ref-10`, `ref-25`, `ref-34`), refined artful `Cormorant Garamond` light serif `COLLEX` title typography, and K-04 limb bone alignment polish |
