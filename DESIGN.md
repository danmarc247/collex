---
version: "alpha"
name: "Collex"
description: "Clinical Swiss Monochrome Telemetry meets Brutalist Noir Sci-Fi ARPG — grounded scanned PBR, chiaroscuro lighting, chamfered dual-tone HUD, and pure #000000 matte void framing."
colors:
  primary: "#F5F5F7"
  void: "#000000"
  surface: "#0A0A0C"
  surfaceElevated: "#14161B"
  concrete: "#1C1C1E"
  ink: "#F5F5F7"
  muted: "#8C8C94"
  borderHairline: "#3A3D45"
  accent:
    crimson: "#FF2442"
    cyan: "#18E0D0"
    iceCyan: "#D4F4FF"
    sodiumAmber: "#FFB347"
    ochre: "#C8A258"
    ultraviolet: "#B088FF"
  rarity:
    common: "#E8E8E8"
    uncommon: "#36D96A"
    rare: "#3B8CFF"
    epic: "#B455FF"
    legendary: "#FF8A1F"
    artifact: "#FF2442"
  biomes:
    noirGround: "#2A2E33"
    highKeyPaper: "#F4F4F6"
    cyanotypeBlue: "#102854"
    ferrofluidRust: "#7A361C"
    amberDew: "#C87D1A"
typography:
  logo:
    fontFamily: "Bodoni Moda"
    fontSize: "4.5rem"
    fontWeight: 400
    letterSpacing: "0.18em"
    lineHeight: 1.05
  h1:
    fontFamily: "Inter"
    fontSize: "1.75rem"
    fontWeight: 700
    letterSpacing: "0.14em"
    lineHeight: 1.2
  h2:
    fontFamily: "Inter"
    fontSize: "1.125rem"
    fontWeight: 700
    letterSpacing: "0.14em"
    lineHeight: 1.25
  h3:
    fontFamily: "Inter"
    fontSize: "0.875rem"
    fontWeight: 700
    letterSpacing: "0.16em"
    lineHeight: 1.3
  body:
    fontFamily: "Inter"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  mono:
    fontFamily: "IBM Plex Mono"
    fontSize: "0.75rem"
    fontWeight: 400
    letterSpacing: "0.1em"
    lineHeight: 1.4
  micro:
    fontFamily: "IBM Plex Mono"
    fontSize: "0.625rem"
    fontWeight: 500
    letterSpacing: "0.16em"
    lineHeight: 1.3
rounded:
  none: "0px"
  xs: "2px"
  pill: "999px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
motion:
  fast:
    duration: "140ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  open:
    duration: "200ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  close:
    duration: "120ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  answer:
    duration: "160ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  travel:
    duration: "220ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  count:
    duration: "240ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  line:
    duration: "280ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
  distance:
    panel: "24px"
    content: "8px"
  editorial:
    duration: "680ms"
    timingFunction: "cubic-bezier(0.16, 1, 0.3, 1)"
components:
  button-primary:
    backgroundColor: "{colors.void}"
    textColor: "{colors.primary}"
    typography: "{typography.h3}"
    rounded: "{rounded.none}"
    padding: "{spacing.sm}"
  button-danger:
    backgroundColor: "{colors.void}"
    textColor: "{colors.accent.crimson}"
    typography: "{typography.h3}"
    rounded: "{rounded.none}"
    padding: "{spacing.sm}"
  modal-telemetry:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "{spacing.lg}"
  badge-live:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.void}"
    typography: "{typography.micro}"
    rounded: "{rounded.none}"
    padding: "{spacing.xs}"
  badge-alert:
    backgroundColor: "{colors.accent.crimson}"
    textColor: "{colors.void}"
    typography: "{typography.micro}"
    rounded: "{rounded.none}"
    padding: "{spacing.xs}"
---

# Collex Design System (`DESIGN.md`)

> **Perceptual Upstream Brief:** See [`MOOD.md`](MOOD.md) (authored via `mood-protocol`) and the visual archive in `style-refs/` (`ref-01.jpg`–`ref-150.jpg` + `anti-01-waving-shader-slop.jpg`). Every token below is anchored to that moodboard and synchronized with `src/game/hud/hud.css`, `src/sim/items/tuning.ts`, and `src/game/view/level/tilesets.ts`.

## Overview

**Brutalist Noir Sci-Fi ARPG meets Clinical Swiss Telemetry.**

Collex is a dark, rain-slicked top-down science-fiction action RPG set in **Sector Zero**. Visually, it is a **real, grounded, tasteful game — never a shader demo**. Solid opaque hexagonal concrete and metal terrain drops cleanly into pure `#000000` matte architectural voids, lit by chiaroscuro sodium/regional key lights casting crisp dynamic PCF shadows over scanned CC0 normal-mapped PBR materials.

Over this stark physical world sits a razor-sharp Swiss monochrome telemetry HUD (`Inter` + `IBM Plex Mono` + `Bodoni Moda` display titles) fused with chamfered dual-tone broadcast frames (arterial crimson `#FF2442` and electric ice-cyan `#18E0D0`), 1px vector hairlines, and kinetic GSAP/D3 data visualizations.

**Narrative & Framing Rule:** Collex is **100% pure hard sci-fi** from boot through Sectors I–II. Zero film-set, movie, "cut", "take", "director", "audience", or "greenroom" terminology may appear anywhere in UI, HUD, code, or early dialogue, and zero hints of unreality may surface early.

## Colors

The color system enforces **extreme figure-ground separation**: near-monochrome pitch-black architecture and clinical white ink, pierced strictly by purposeful semantic accents and rare combat pigment.

- **Void (`#000000`):** Absolute matte black for unwalkable sector borders, wall tops, and primary HUD backdrop. Never muddy dark grey.
- **Surface (`#0A0A0C`) & Elevated (`#14161B`):** Modal containers, inventory panes, and telemetry cards with hairline borders (`#3A3D45`).
- **Ink (`#F5F5F7`) & Muted (`#8C8C94`):** Primary high-contrast typography and secondary metadata/timestamps.
- **Dual-Tone Signal Accents:**
  - **Arterial Crimson (`#FF2442`):** Threat, boss callouts, lethal telegraphs, bracketed broadcast headers (`[ ALERT ]`), and Artifact-tier loot.
  - **Electric Cyan (`#18E0D0` / `#D4F4FF`):** Player focus, active navigation beacons, focus rings, telemetry radar polygons, and exit portals.
  - **Sodium Amber (`#FFB347`) & Ochre (`#C8A258`):** Industrial floodlights, Foundry grading, and calibration markers.
  - **Ultraviolet (`#B088FF`):** Optic/Gallery biome accents and Epic-tier energy.

### Standard 6-Tier ARPG Item Rarity Scale
Fixed-level items (items do **not** scale with player level; Unit K-04 levels `1–30` via XP and salvages older gear for crafting resources) strictly use the canonical ARPG color ramp (`src/sim/items/tuning.ts`):

| Tier | Name | Hex | Token |
|---|---|---|---|
| 1 | Common | `#E8E8E8` | `{colors.rarity.common}` |
| 2 | Uncommon | `#36D96A` | `{colors.rarity.uncommon}` |
| 3 | Rare | `#3B8CFF` | `{colors.rarity.rare}` |
| 4 | Epic | `#B455FF` | `{colors.rarity.epic}` |
| 5 | Legendary | `#FF8A1F` | `{colors.rarity.legendary}` |
| 6 | Artifact (extremely rare) | `#FF2442` | `{colors.rarity.artifact}` |

### Interface colour roles and skins
Interface styles never name a colour directly. They use the `--ui-*` roles in `src/game/hud/skinTokens.css`, and `tests/unit/game/colorRoles.test.ts` rejects direct colours. Both skins define every role:

| Role | Industrial Noir | High-Contrast Telemetry |
|---|---|---|
| Surface: base, elevated, raised | `#000000`, `#0A0A0C`, `#14161B` | `#000000`, `#0B0D12`, `#14161B` |
| Border: faint, subtle, mid, strong | `#2A2D35`, `#3A3D45`, `#4A4E58`, `#6B707D` | `#9AA4B5`, `#C8D0DC`, `#DCE2EC`, `#FFFFFF` |
| Ink: full, soft, muted | `#F5F5F7`, `#C4C7D0`, `#8C8C94` | `#FFFFFF`, `#FFFFFF`, `#DCE2EC` |
| Primary, warning, danger | `#18E0D0`, `#FFB347`, `#FF2442` | `#00FFFF`, `#FFD60A`, `#FF7A90` (red fills `#FF5C72`) |
| Lowest text contrast | 4.5 to 1 | 7 to 1 |

- Primary, warning and danger also have `-ink` (light text), `-line` (dark line) and `-deep` (dark fill).
- Item tiers use `tierVar()` in `src/game/hud/rarity.ts`. Industrial Noir repeats `TIER_COLORS`, so bag and world agree.
- For a transparent tint write `color-mix(in srgb, var(--ui-ink) 22%, transparent)`.
- Canvas drawing (minimap, loader, travel effect) keeps fixed colours, because a canvas cannot read roles.
- **Overlay texts:** place names, story lines, notifications, tasks and alerts appear word by word (55 ms a word, 0.9 s at most), each word with a soft low tone. Conversations type letter by letter and take about twice as long. Reduced motion shows the text at once, without the tone. Use `createWordReveal`.
- **Signature:** the Bodoni Moda serif and the crimson and cyan glitch belong to both skins. A skin changes colours, never these. Only reduced motion and reduced flashing calm the glitch.

[Compare both skins before and after](docs/engineering/media/decisions/color-roles.jpg).

### Five-Sector Regional Color Grading
Each of the 5 Sectors (16 Zone tilesets + 5 Outpost-04 Hub variants in `src/game/view/level/tilesets.ts`) grades its key light, normal-mapped PBR surface set, and focal accents distinctly — never a uniform tint swap. The key light is a warm sodium lamp pulled 18% towards the zone accent. Near-black floors show mostly reflected light, so Triptych Monolith, Polarized Prism, Synaptic Cortex, Outpost V and Bloom Gallery name their own light (`lights/keyTints.ts`):

1. **Sector I — Surface & Sub-Deck:** Corroded monochrome concrete, cobalt rain, damp media-wall cyan-white (`#2A2E33`, `#102854`, `#18E0D0`).
2. **Sector II — Foundry & Ferrofluid:** Hairline-cracked slabs, oxidized copper-rust, molten sodium amber (`#7A361C`, `#FFB347`, `#C87D1A`).
3. **Sector III — Gallery & Optic:** Mirror-black floors, backlit white/lilac triptych monoliths, ruby-turquoise polarized prism (`#000000`, `#B088FF`, `#FF2442`, `#18E0D0`).
4. **Sector IV — Blueprint & Bleached Space:** High-key alabaster paper (`#F4F4F6`), crisp black ink geometry (`#000000`), crimson/cyan drafting arcs, molten gold frost seams.
5. **Sector V — Signal Collapse:** Pitch-black void, taut white tensile filaments, cerulean/amber astrolabe rings, culminating in the sunlit concrete-and-water Finale hall (`ref-71.jpg`).

## Typography

Typography pairs **high-fashion editorial gravitas** for the title with **clinical Swiss telemetry precision** for gameplay HUD and data readouts:

- **Title & Major Editorial Marks (`Bodoni Moda`):** Light-to-regular high-contrast serif (`4.5rem`, tracking `0.18em`), revealed with logarithmic split-character GSAP choreography (`src/engine/gsapUi.ts`). Never edgy/grunge sci-fi fonts.
- **UI Headers, Labels & Buttons (`Inter` / `Noto Sans`):** Bold uppercase with generous letter-spacing (`0.12em–0.16em`) and `font-variant-numeric: tabular-nums` so live counters never jitter horizontally.
- **Telemetry, Coordinates, Stats & Code (`IBM Plex Mono`):** Crisp scientific monospace (`0.625rem–0.75rem`) for hex coordinates, frame stats, item affixes, and broadcast headers.
- **Source:** all four families are served with the game from `src/game/hud/fonts.css`; never link a font host.
- **Motion Discipline:** Use logarithmic easing (`expo.out` / `cubic-bezier(0.16, 1, 0.3, 1)`) via GSAP/Motion. Every UI animation automatically skips under `prefers-reduced-motion` and `?test=1`.

## Layout

- **Corner-Anchored Non-Obstructive HUD (`src/game/hud/`):**
  - **Top-Left:** Currencies (Scrip, Alloy, Cipher Keys). The kill counter stands below them: a sharp Bodoni Moda numeral on a black field with a torn right edge. Rows of light drag out of it and slide back while the time runs out. It grows at 10, 25, 50 and 100; a few bands jump only when the count changes.
  - **Top-Center:** Editorial Zone Name & Depth banner with tracking-collapse reveal.
  - **Top-Right:** Circular 60-tick Tactical Radar Mini-Map + live hex coordinates + optional `stats-gl` telemetry.
  - **Bottom-Left:** Integrity, Stamina, Rating/Entropy meters, and Stim cartridge counter.
  - **Bottom-Center:** Context interact prompt, branching `inkjs` conversation pane, action hotbar, and barks.
- **Navigation Map Triad:**
  1. **Mini-Map (Always-On HUD):** Circular 1px vector radar (`ref-10.png` + `ref-78.jpg` 60-tick compass ring, FOV sight cone, off-radar cyan exit beacon).
  2. **Local Map (`[M]`):** Translucent `480×480` fog-of-war hex sector overlay with zoom/pan.
  3. **World Sector Atlas (`[N]`):** 5-Sector interconnected grid showing all 5 Outposts, 16 Zones, Boss intel, palette swatches, and 1-click deployment.
- **Inventory & Character Screen (`[I]`):** Three-column layout combining an interactive D3 6-axis Combat Telemetry Radar + drag-to-rotate articulated K-04 rig preview, equipped paper-doll slots with level and stats below them, 40-cell bag, and live stat comparison inspector.

### Size scale

`src/game/hud/styles/size.css` holds every step, each multiplied by `--hud-scale`, so padding, buttons and boxes grow with the text. Values below apply at 1280×720.

| Use | Tokens |
|---|---|
| Padding, margin, gap | `--sp-2xs` 2 · `--sp-xs` 4 · `--sp-sm` 8 · `--sp-md` 12 · `--sp-lg` 16 · `--sp-xl` 24 · `--sp-2xl` 32 px |
| Text, never below 12 px | `--fs-xs` 12 · `--fs-sm` 13 · `--fs-md` 14 · `--fs-lg` 16 · `--fs-xl` 18 px |
| Button and field height | `--ctl-sm` 28 · `--ctl-md` 36 · `--ctl-lg` 44 px |
| Dialog width | `--dlg-sm` 460 (pause, death) · `--dlg-side` 540 (stations) · `--dlg-md` 640 (settings, conversation) · `--dlg-lg` 720 (title) · `--dlg-xl` 1040 px (skills, stash) |

- Dialog headers use `sm` by `lg`, bodies `md` by `lg`, and related rows `sm` apart.
- A dialog holds the same number of characters per line from 720p to 4K and always leaves 16 px to each window edge.
- `tests/unit/game/sizeScale.test.ts` rejects raw pixel spacing in dialog styles. `tests/browser/dialogSizes.browser.test.ts` measures eight dialogs at four window sizes.

![Settings at 3840×2160](docs/engineering/media/decisions/sizes-settings-after.png)

## Elevation & Depth

![Five tilesets before and after their own key light](docs/engineering/media/decisions/key-light.jpg)

- **World Terrain:** 100% solid opaque hex slabs and stepped brutalist wall prisms with pure `#000000` matte void on wall tops and unwalkable exterior space (`ref-77.jpg`). **No translucent floors; no distracting undercity visible through the ground.**
- **Chiaroscuro Lighting:** Low noir hemisphere fill (`0.62` in dark biomes, `0.92` in high-key white biomes) paired with a strong regional shadow-casting key light (`3.55`, PCF shadows snapped to light-space texels) so Poly Haven normal maps and dynamic shadows define depth.
- **Post-Processing Restraint:** Crisp Retina DPR (adaptive for smooth 60fps), `ACESFilmicToneMapping` (`exposure: 1.0`), tight high-threshold bloom (`strength: 0.16`, `threshold: 0.96`), zero resting chromatic blur, zero murky fog sheets. Pixelation + horizontal glitch-slice shader activates **only** during `uFade` Zone warp transitions.
- **UI Z-Order:** Canvas (`0`) → Playing HUD (`10`) → Expanded Local Map (`35`) → Modal Dialogs / World Atlas (`50`) → `Tab` Debug Sandbox (`60`) → Intro Loader (`100`).

## Shapes

- **0px Swiss Hairlines (`rounded.none`):** Buttons, cards, tables, and stat bars use sharp 90° corners and 1px hairline borders — never bubbly SaaS rounded rectangles.
- **Chamfered Telemetry Frames:** Primary modal panels (`ref-79.jpg`) use angled `clip-path` bevels, notched left-edge vent accents, and subtle crimson→cyan dual-tone rim rules.
- **Circular Radar:** `rounded.pill` (`50%`) strictly reserved for the circular `N/E/S/W` radar frame and pinpoint target dots.
- **Hexagonal World Geometry:** True odd-r pointy-top hexagons (`src/sim/core/hex.ts`) across macro-scale `6–12×` sectors (`maze`, `prairie`, `cave`, `courtyard`, `spoke_ring`, `catwalk_islands`).

## Components

- **Buttons (`.btn`, `.btn-big`, `.dbg-btn`):** Pure `#000000` fill, 1px hairline border, uppercase `Inter` bold, crisp cyan focus rail (`2px solid #18E0D0`), Arrow-key + Tab navigation, and ultra-subtle hover micro-glitch on menu/shop panels only.
- **Modal Dialogs (`.dlg`):** `role="dialog"`, `aria-modal="true"`, Tab focus trap, the shared entrance of **Motion** below, chamfered telemetry border.
- **Redaction Highlight Pills (`ref-30.jpg`):** Solid high-contrast rectangular tags (`#FFFFFF` on `#000000` for `LIVE`, `#FF2442` on `#FFFFFF` for `ALERT`/`BOSS`/`WIP`, or tier hex for item rarities).
- **Debug Sandbox & Library Atlas (`Tab` / `F9`):** Instant toggle overlay for summoning any enemy, swarm, elite, boss, item tier 1–6, weapon class, currency, or inspecting the live `LIBRARIES & GRAPH` architecture tab.

## Motion

Menus speak one language, kept in `src/game/hud/menuMotion/` (values in `tokens.ts`, the same as `motion` above). A menu calls that module and never animates by itself.

- **Only what changed moves**, a short way, and ends within 120 to 280 ms on one ease out. What reads the same stands still.
- **Panels come from their edge**, 24 px: flow menus and the atlas from the top, bag, skills, guide and conversations from the dock below, counters of the outpost and the local map from the right. They leave faster than they come, and not at all when another panel takes their place.
- **Selection travels.** A 1 px frame goes from the old item, tab or skill to the new one. State and focus are right before it moves.
- **Tab content** slides 8 px from the side of the new tab and fades in.
- **Numbers count** to the new value. A gain, a loss or a new piece tints its box once in cyan, crimson or the rarity colour; neutral changes only count.
- **Hairlines** under headings draw in once when the panel opens.
- **One idle mark** per panel at most: the drifting trace in the pause header, the turning unit in the inventory.
- Only `translate`, `scale`, `transform` and `opacity` are animated. No glow, bounce, glitch or constant pulse. Reduced motion and `?test=1` show the end state in the first frame; *Reduce flashing* fades panels and drops the tints.

## 3D Art Direction & World Rules

- **Hero — Unit K-04 (`src/game/view/actors/heroMesh.ts`):** Lean 7.5-head figure in a working pressure suit, on its own skeleton, with 2 materials: the body with baked maps (colour, light/roughness/metal, relief), and the equipment. Gloss-white bubble helmet with a black mirror visor in a cyan ring and wire antennae, quilted charcoal suit under a flight vest with webbing and small print, one crimson shell on the right upper arm, split coat-tails lined in crimson, layered trousers (patched outer cloth, straps, one hard worn plate on each knee, a pocket on the left thigh, a hose on the right), white boot shafts, dark boots. Sewn, strapped and coated, never plate armour: chest equipment is a layered pressure vest with flat plates, hoses and a worn number. **Light strips:** a few thin teal strips lie on real edges at the back (collar, pack, shoulders, forearms, boots), at most 3 % of what the camera sees, dimmer than warnings and loot, all steady. **Polish:** the hard shells are smooth lacquer and mirror the nearest lamps as one travelling streak (`lampBars.ts`); cloth, webbing and hoses stay matt. They draw the outline on dark floors and go down on white ones. No cyan along seams. **Portrait:** the character screen lights the same figure with one hard cold key from the side, one lamp bar that runs over the polished parts while K-04 turns slowly, and a weak edge in the accent of the current Zone, on a worn dark steel disc with one polished ring; shadows go nearly black, without bloom. Its maps carry more wear than those of play. K-04 fills the frame, breathes, shifts the weight and glances at the wrist; all of that rests with reduced motion.
- **Weapons:** 100% industrial sci-fi hardware (`ref-49.jpg`) — Acoustic Sonic Pole-Cannon, Arc-Baton, Pneumatic Shotgun, Rail Rifle, Industrial Multi-Tool. Zero medieval swords, axes, or shields.
- **Enemies & Bosses:** Role-distinct hard-surface sci-fi silhouettes (`standin`, `runner`, `enforcer`, `heretic`, `drone`, `understudy` boss with symmetrical chrome Rorschach crown), shared cached geometries & materials, visually matched and color-graded to the active tileset.
- **Finish and wear.** Keep most of each silhouette in graphite, aged nickel, ceramic or oxidised copper. Use the scanned ground textures from Poly Haven and ambientCG. On equipment, let the key light pick up bevels and brushed normals. Break registration marks at worn edges and keep grime fixed to the moving part.
- **Light sources.** Set small luminous elements inside a housing. Keep the surrounding plate dark enough to see the fasteners and cavities. Reserve brighter, larger fields of colour for information the player needs, including threats, exits and the active item tier. Keep the ground reticle a hairline.
- **Installations.** Let each outpost have one slow moving image. Suspended faces and industrial clamps can interrupt its light. Only the Gallery carries a small reflection of the film underfoot. Reduced motion restores the still wall and ordinary floor.

## Do's and Don'ts

### Do
- **Do** treat Collex as a grounded, tasteful ARPG built on crisp scanned normal-mapped PBR, dynamic shadows, and pure `#000000` matte void framing.
- **Do** keep UI animations logarithmic (`expo.out`), restrained, and automatically disabled in `?test=1` and `prefers-reduced-motion`.
- **Do** use the exact 6-tier ARPG rarity colors (`#E8E8E8`, `#36D96A`, `#3B8CFF`, `#B455FF`, `#FF8A1F`, `#FF2442`) everywhere items appear.
- **Do** keep `src/sim/` 100% pure (zero Three.js, zero DOM, deterministic fixed `1/60s` steps) and `three/webgpu` + `three/tsl` as the sole renderer.
- **Do** pair `DESIGN.md` with `MOOD.md` before making any visual, lighting, shader, or HUD decision.

### Don't
- **Don't** turn floors or walls into noisy waving, rainbow, or psychedelic shader demos (see `style-refs/anti-01-waving-shader-slop.jpg`).
- **Don't** render translucent floors or a visible undercity beneath walkable terrain — unwalkable space is solid `#000000` matte void.
- **Don't** fall back on glossy/clean mainstream sci-fi clichés (plastic armor, sterile glowing panels, neon-wash ambient light, generic neon tubes) — keep every material weathered, brutalist, gritty, and tactile (`MOOD.md`, `Collex-2hx`).
- **Don't** use chunky cartoon or medieval meshes/weapons anywhere in the game.
- **Don't** use film-set / movie / "cut" / "take" / "director" / "greenroom" terminology or leak early unreality hints in UI, docs, or Sectors I–II.
- **Don't** reference other games or franchises in code, docs, commits, or game text.
- **Don't** generate or source music. The owner supplies one `.mp3` loop per slot, 42 slots (`CUSTOM_MUSIC.md`).
- **Don't** link `style-refs/` from `README.md`.
