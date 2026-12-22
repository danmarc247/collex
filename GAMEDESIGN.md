# COLLEX — Game Design & Visual Architecture Document

> **Terminology Standard:** The campaign is divided into **5 Installments** (Installments I–V). Playable areas are called **Zones** (never "missions"). Safe areas are **Hubs** (`Outpost-04`). Canonical design tokens live in [`DESIGN.md`](DESIGN.md) and perceptual art direction in [`MOOD.md`](MOOD.md).

---

## 1. Core Premise & Aesthetic Pillar

**COLLEX** is a single-player, top-down hexagonal action RPG set in **Sector Zero** — a rain-soaked, avant-garde brutalist megastructure where stark monochrome architectural spaces collide with violent mixed-media combat paint, luminous projection walls, and clinical Swiss telemetry.

- **Protagonist:** Unit K-04 — a lean, gaunt, monochrome-veiled operative (`style-refs/ref-01.jpg`) wielding weathered industrial tools, pneumatic weapons, and brutalist acoustic/rail hardware — leaving clean/glossy mainstream sci-fi tropes behind.
- **Hybrid World Architecture:** Combines **statically authored Hubs & landmark anchor rooms** with **procedurally generated hexagonal Zones** (true pointy-top odd-r hex tiling across geometry, navigation, collision, floor masks, and circular radar).
- **Audio Mandate:** Layered procedural ambience, reverb, delay, and kinetic spatial effects. **Music** is never generated: the owner supplies one loop per slot for the main menu, hubs, zones, boss encounters, won game, refused finale and credits (42 slots, `CUSTOM_MUSIC.md`).

---

## 2. Master Palette & Design System

### Overall Palette Architecture
All **16 Zone Tilesets** (plus the 5 `Outpost-04` Hub variants) derive from one unified **Master Palette System** (`DESIGN.md` + `MOOD.md`) with per-tileset hue skews, luminance inversions (pitch-black noir vs. high-key alabaster white), and harsh, weathered brutalist materiality:

- **Noir Anchor:** `#000000` pitch-black shadow void, `#14161a` wet corroded concrete, `#f5f5f7` blown-out white speculars.
- **High-Key Inversion (Installment IV):** `#f4f4f6` alabaster/vellum void with `#111113` crisp ink geometry.
- **Signal Accents (Skewed per Installment):**
  - Arterial Crimson (`#FF2442`) — hostility, tracking boxes, danger, Installment I/III/V accents.
  - Telemetry Cyan (`#18E0D0` / `#D4F4FF`) — projection rivers, cellular media walls, Hub sanctuary.
  - Sodium Amber / Ochre (`#FFB347` / `#C8A258`) — Installment II lightboxes, ferrofluid, golden spores.
  - Ultraviolet (`#B088FF`) — Installment III bloom walls & triptych overhead rigs.
  - Prussian Cobalt (`#102854`) — cyanotype vaults & storm chasms.

### Clinical Swiss UI & Typography
- **Title Display:** `Bodoni Moda` (editorial serif) centered over a live, breathing 3D Splintered-Web tensile sculpture (`#000` void).
- **HUD Numerals & Headers:** `Inter` (`200`–`500`, `tabular-nums`) for large ultra-light counters and clean headers.
- **Telemetry & Micro-Type:** `IBM Plex Mono` (`300`–`500`) for coordinates, status tags, hex readouts, and action keys.
- **Chrome & Radar:** 1px hairline monochrome frames (`#000` / `#fff` / `#888`), diagonal crosshatched charcoal modal backdrops with minimalist `sine / square / triangle` waveform glyphs, solid redaction-block tier pills, and a pure-black **circular `N / E / S / W` vector telemetry radar**.

---

## 3. Campaign Structure: 5 Installments & 16 Regional Hex Tilesets

Every regional tileset is a **complete self-contained ecosystem** owning its own:
1. Hexagonal floor & stepped brutalist wall shaders + skybox/chasm backdrop
2. Signature props, "furniture", and focal projection/landmark walls
3. Visually matched enemies (sheared monochrome humanoids, filigree elites, symmetrical Rorschach horned bosses, red-tracked translucent medusa anomalies, or pure ink silhouettes)
4. Variations of friendly operators, modular consoles, portals, and stations

### Hub — `Outpost-04`
- **Tileset:** `projection_sanctuary`
- **Visual Ecosystem:** Pitch-black mirror-wet hex floor crossed by flowing cyan light rivers; towering walls radiating cascading cyan waterfalls and blooming magenta/gold particle clusters; dark-silhouette technicians hunched over tangled modular patch-bay consoles lit by gooseneck lamps; circular Turing reaction-diffusion portal medallion.

### Installment I — Surface & Sub-Deck *(3 Zones)*
| # | Tileset ID | Zone Look & Ecosystem | Matched Enemies |
|---|---|---|---|
| 1 | `corroded_noir` | Xerox-corroded monochrome concrete, dual-scale hexagonal honeycomb rain grating, pitch-black shadows sliced by grainy white & crimson vertical streaks, midnight-cobalt storm chasm + vertical beam | Horizontally-sheared monochrome humanoids + red-tracked medusa drones |
| 2 | `subdeck_media` | Underground parking-deck concrete, yellow-banded numbered structural hex columns, damp scuffed floor lit by floor-to-ceiling cellular blue-white LED media walls | Sheared monochrome humanoids + sub-deck enforcers |
| 3 | `cyanotype_vault` | Analog Prussian-blue cyanotype photogram hex cavities outlined in rough chalk-white polygonal borders, deep indigo rain chasm | Sheared monochrome humanoids + cobalt-rimmed drones |

### Installment II — Foundry & Ferrofluid *(3 Zones)*
| # | Tileset ID | Zone Look & Ecosystem | Matched Enemies |
|---|---|---|---|
| 4 | `sodium_lightbox` | Pale hairline-cracked architectural concrete hex slabs, monumental monochrome vertical-scanline light walls, sodium-amber & oxidized dark-verdigris mullioned lightbox chasm | Stark chiaroscuro sheared figures + black-and-white filigree Elites |
| 5 | `ferrofluid_forge` | Dark oxidized iron hexes crossed by rhythmic copper-rust & brushed-silver anisotropic ferrofluid flow-field wave channels, harsh crimson/white flares | Filigree Elites + heavy horned Rorschach bruisers |
| 6 | `amber_dew` | Molten honey-gold & espresso-black glossy resin hexes, refractive amber droplets, radial golden spore filaments & warm bokeh chasm | Golden-rimmed translucent medusa anomalies + dark silhouettes |

### Installment III — Gallery & Optic *(3 Zones)*
| # | Tileset ID | Zone Look & Ecosystem | Matched Enemies |
|---|---|---|---|
| 7 | `bloom_gallery` | Mirror-black hex floors, thin-mullioned multi-panel backlit lilac/periwinkle/ice-white organic bloom walls, crimson & ice-cyan turbulent ink-cloud chasm | Pure pitch-black silhouettes + translucent medusa swarms |
| 8 | `triptych_monolith` | Mirror-black gallery floor with concentric grainy chromatic arc-rings, blinding ice-white 3-panel triptych screens with dissolving black particle flocks, whisper of violet overhead | Pure pitch-black backlit silhouettes + dissolving ink-ash flocks |
| 9 | `polarized_prism` | Polarized-microscopy glossy ruby-crimson faceted hex plates over pitch black, sliced by incandescent electric-turquoise & fiery-amber chevron light prisms | Prismatic filigree Elites + sheared silhouettes |

### Installment IV — Blueprint & Bleached Space *(3 Zones)*
| # | Tileset ID | Zone Look & Ecosystem | Matched Enemies |
|---|---|---|---|
| 10 | `white_void` | High-key alabaster-white `#f2f2f5` hex slabs with hairline cracks, white fog, dusty magenta & olive-ochre cellular point-cloud chasm, glossy ivory Voronoi coral-bone sculptures | Stark pitch-black ink silhouettes & calligraphic filigree Elites |
| 11 | `schematic_vellum` | Crisp pure-white drafting-vellum hex floor inked with razor-thin black, crimson, and cyan CAD projection arcs & compass rings, crisp black-ink wall edges | Pitch-black calligraphic filigree silhouettes moving across a live blueprint |
| 12 | `frost_monolith` | Snow-frosted pale stone-grey brutalist hex ruins surrounded by white frosted spires, cracked open with glowing molten-gold circuit veins | Gold-veined monochrome bruisers + stark ink silhouettes |

### Installment V — Signal Collapse & Deep Structure *(3 Zones + 1 Final Boss Stage)*
| # | Tileset ID | Zone Look & Ecosystem | Matched Enemies |
|---|---|---|---|
| 13 | `splintered_web` | Matte `#0a0a0c` stepped CAD-wireframe hex vaults laced with living animated white radial tensile filaments & pulsing Voronoi fracture seams | Fractured tensile-web silhouettes + filigree Elites |
| 14 | `astrolabe_abyss` | Obsidian hexes etched with concentric hairline white astrolabe rings & radial triangulation rays, split cerulean-violet & golden-ochre cloud chasm with drifting white flocks | Red-tracked translucent medusa anomalies + sheared humanoids |
| 15 | `synaptic_cortex` | Glossy obsidian folded hex ridges dusted with warm gold micro-sparks, glowing white synaptic node-webs, iridescent horizontally-streaked chromatic bokeh orbs | Bioluminescent medusa swarms + horned Rorschach Elites |
| 16 | `wet_room_finale` | **Installment V Final Boss Stage:** Flooded mirror-black concrete hall hexes, monumental split-monolith cutouts opening onto sunlit sky and calm water (`ref-71.jpg`), concentric grainy arc-ring arena floor | Full Ensemble & End Boss climax (`ref-65`, `ref-66`) |

---

## 4. Combat, Paint & Progression Pillars

- **Movement & Controls:** Responsive top-down ARPG controls (LMB move/attack/interact, RMB/Shift+LMB stationary attack, WASD direct movement, Space cursor-aimed dodge, full W3C Gamepad twin-stick support) with 4-pass exact circle-vs-hexagon collision.
- **Permanent Expressionist Paint:** Combat hits and heavy weapons spray layered, scraped mixed-media pigment smears (arterial crimson, acid green, chalk white, deep violet, black) permanently onto the hex floor.
- **Equipment & Economy:** 6 canonical ARPG progression tiers (`Common` `#E8E8E8` → `Uncommon` `#36D96A` → `Rare` `#3B8CFF` → `Epic` `#B455FF` → `Legendary` `#FF8A1F` → `Artifact` `#FF2442`) with fixed-level items salvaged for **Scrip**, **Alloy**, and **Cipher Keys** at `Outpost-04` Hub stations.

---

## 5. Zone Entry Fly-By Sequence
- Every time K-04 enters a new Zone, the camera performs a dramatic real-time architectural fly-by descending across the Zone's active hex tileset (stepped monoliths, skybox chasm, and glowing landmark walls) paired with a crisp Swiss monochrome Installment/Zone chyron before locking onto K-04 (skipped automatically in `?test=1` automated runs).

---

## 6. Performance & 5 Levels of Visual Detail
- Shaders are kept **subtle, selective, and fast** (no heavy raymarch loops; focal-panel projection gating).
- Settings expose **5 Detail Levels** (always defaulting to **Ultra High**):
  1. **Minimal (Shaders Off)** — bare crisp hex geometry, zero rain/chasm/wall shaders.
  2. **Low (Reduced Shaders)** — lightweight lighting & base hex floor.
  3. **Medium** — standard hex shaders, light pool, rain, undercity piers.
  4. **High** — full regional shaders, focal-panel projections, bloom, reflections.
  5. **Ultra High (Default)** — full 5-tier quality across all 16 Zone tilesets & 5 Hub variants.

### 5 Distinct Hub Variants (`Outpost-04` per Installment)
- **Hub I (`projection_sanctuary`):** Ice-cyan light rivers & cascading magenta/gold projection walls.
- **Hub II (`hub_foundry`):** Sodium-amber light rivers, monochrome scanline monoliths & mullioned lightbox chasm.
- **Hub III (`hub_gallery`):** Ultraviolet/lilac bloom projection panels & crimson/cyan ink chasm.
- **Hub IV (`hub_bleach`):** High-key alabaster/vellum white sanctuary with crisp black/crimson drafting lines.
- **Hub V (`hub_collapse`):** Stark pitch-black mirror hall, blinding white triptych screens & taut tensile filaments.

---

## 7. Per-Tileset 5-Tier Enemy Ecology
Every regional tileset fields its own visually and behaviourally distinct enemy roster across 5 scale/pack tiers:

| Tier | Species Count / Tileset | Pack Size | Visual & Tactical Role |
|---|---|---|---|
| **Swarm (Very Small)** | 2–3 species | 10–30 | Fast, fragile swarmers (ink-mites, medusa polyps, wire-sparks) that rush in packs and burst into expressionist paint |
| **Core (Small–Medium)** | 5–7 species | 3–5 | Tactical squads (horizontally-sheared humanoids `ref-13`, UV dancers `ref-41`, ranged flare-techs, drifter medusas `ref-26`) |
| **Heavy Solo (Large)** | 3–5 species | 1 (solo) | Commanding lone threats (plate juggernauts, giant Fresnel medusa bells, Voronoi bone-constructs `ref-21`) |
| **Rare Elite (Very Large)** | 1–3 species | 1 (rare) | Towering champions wrapped in orbiting black-and-white calligraphic filigree (`ref-24`) & redaction auras |
| **Boss (Super-Large)** | 6 distinct Installment archetypes (`ref-55`–`ref-60`) + End Boss (`ref-65`, `ref-66`) | 1 (climax) | Monumental centerpiece — biome-matched sovereigns culminating in the multi-phase End Boss |
