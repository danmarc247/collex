# Mood: Noir Telemetry & Brutalist Chiaroscuro

> **Protocol:** Authored via [`mood-protocol`](https://github.com/Owl-Listener/perceptual-protocols/tree/main/mood-protocol) from all 150 visual references (`style-refs/ref-01.jpg`–`ref-150.jpg`) plus 1 explicit anti-reference (`style-refs/anti-01-waving-shader-slop.jpg`).
> **Downstream Design System:** Every perceptual quality below maps directly into [`DESIGN.md`](DESIGN.md) tokens and components (`MOOD.md → DESIGN.md → AGENTS.md → shipped UI & 3D`).

## Essence

*(Owner's text of 30 December 2026, merged with the older brief.)* Dark, atmospheric, dystopian science fiction. Monumental brutalist architecture and towering megastructures make every human figure look tiny. The world is nearly monochrome: slate grey, charcoal black, cold steel blue. Only sharp, isolated light breaks it: crimson, cyan, magenta or stark white. Thick haze, hard backlight, black silhouettes and deep shadow; smooth concrete, wet reflecting floors, weathered metal and exact cybernetic patterns. Sterile, oppressive, silent.

Over it lies the razor-sharp display of a scientific instrument, and fights leave violent splashes of pigment on raw concrete. It is a real, physical action game with the poise of a monochrome gallery, never a noisy neon shader demo.

### Five pillars

| Pillar | What it means | How it reaches the game | References |
|---|---|---|---|
| **Architecture and scale** | megastructures, endless exact corridors, dense vertical slums, monoliths of concrete or metal against tiny silhouettes | one mass per Zone that is far larger than a boss and cut off by the picture; walls grow upwards from repeated parts; light walls, gates and title pictures show the depth the camera cannot | 131, 132, 136, 127, 102 |
| **Colour** | black, grey, slate and muted teal, then one signal light | architecture stays under low saturation; each Zone keeps its own two or three hues (principle 8) and spends its strong colour in thin strips and small lamps | 128, 129, 130 |
| **Light and air** | haze, mist, hard light from behind, upright and straight bars of light that cut the dark | haze lies behind figures and at the rim of the ground, never as a veil over the fight; bars in pairs at strict distances; a thin line of light where wall meets floor | 133, 131, 111 |
| **Material** | raw concrete, wet floors, matt black metal, open cables, clean fields of dots | wet patches repeat the lamps; cables only where a machine is open; dots on light walls and in short traces, never as waves over the ground | 131, 126, 134 |
| **Picture** | wide view, strong one-point perspective | the play camera stays as it is; placement does the work: rows of lamps, seams and walls run to one point, usually the gate or the boss. Title, loading and light wall pictures use the full perspective | 127, 133, 106 |

## Colour

- **Temperature:** Cool clinical monochrome baseline (`#000000` void, `#2A2E33` wet concrete, `#F5F5F7` chalk ink) punctuated by volatile thermal and optical ruptures — industrial sodium amber (`#FFB347`), arterial crimson (`#FF2442`), and surgical electric cyan (`#18E0D0`).
- **Palette (linked to [`DESIGN.md`](DESIGN.md) tokens):**
  - `#000000` "matte void" → `{colors.void}` — unwalkable terrain borders, wall tops, HUD ground
  - `#0A0A0C` "obsidian panel" → `{colors.surface}` — chamfered modal shells & data panes
  - `#2A2E33` "wet brutalist concrete" → `{colors.biomes.noirGround}` — baseline walkable hex slabs
  - `#F5F5F7` "galvanized chalk" → `{colors.ink}` — crisp editorial type, 1px vector hairlines, K-04 ceramic shell
  - `#F4F4F6` "bleached vellum" → `{colors.biomes.highKeyPaper}` — Sector IV high-key white biomes
  - `#FF2442` "arterial crimson" → `{colors.accent.crimson}` — threats, boss crowns, K-04 pauldron, broadcast pills, Artifact loot
  - `#18E0D0` "telemetry cyan" → `{colors.accent.cyan}` — player focus, exit beacons, radar vectors, sub-deck media reflections
  - `#FFB347` "sodium floodlight" → `{colors.accent.sodiumAmber}` — Foundry key light & industrial highlights
  - `#B088FF` "gallery ultraviolet" → `{colors.accent.ultraviolet}` — Sector III bloom monoliths & Epic loot
  - Standard ARPG Loot Ramp → `{colors.rarity.common}` `#E8E8E8` → `{colors.rarity.uncommon}` `#36D96A` → `{colors.rarity.rare}` `#3B8CFF` → `{colors.rarity.epic}` `#B455FF` → `{colors.rarity.legendary}` `#FF8A1F` → `{colors.rarity.artifact}` `#FF2442`
- **Contrast:** Extreme chiaroscuro. Unlit spaces fall cleanly to pure `#000000`; illuminated planes, white backlit triptychs, and specular rain rims cut cleanly through darkness so top-down combat silhouettes read in under 100 ms.
- **Saturation:** Severely restrained on architecture (near-achromatic concrete, slate, oxidized iron, alabaster paper) so concentrated, high-saturation hits (arterial crimson, electric cyan, rarity drops, combat paint splatters) strike with physical violence.

## Typography

- **Character:** Split-register editorial precision — refined, artful high-contrast serif (`Bodoni Moda`) for the `COLLEX` title mark paired with clinical, deadpan scientific modernism (`Inter` + `IBM Plex Mono`) for every HUD counter, coordinate, and modal pane.
- **Weight distribution:** Ultra-thin or regular serif display (`400`) contrasted against tight, bold uppercase section headers (`700`, wide tracking `0.14em–0.18em`) and tabular monospace readouts (`400`, `tabular-nums`) that never jitter during combat.
- **Density:** Generous breathing room on title/intro and modal headers; compact, disciplined Swiss micro-density inside telemetry matrices, radar coordinates, and item comparison tooltips.
- **Suggested pairings (normative in [`DESIGN.md#typography`](DESIGN.md#typography)):** `Bodoni Moda` (display title) + `Inter` (UI headers & body) + `IBM Plex Mono` (telemetry, coordinates, affixes, debug atlas).

## Space & Layout

- **Rhythm:** Monumental negative space around focal anchors (massive backlit walls, vast `6–12×` macro hex chambers framed by pitch-black void), balanced against tight, crisp 1px edge-pinned HUD telemetry that never crowds the center playfield.
- **Grid character:** Rigid mathematical precision — odd-r pointy-top hexagonal geometry in 3D space; 1px Swiss hairline grids, 60-tick circular radar rings, and chamfered broadcast bezels (`clip-path` bevels) in 2D UI.
- **Scale relationships:** Heroic architectural scale dwarfs the lean `1.7m` operative (`ref-09`, `ref-19`, `ref-71`), while enemy hierarchy reads instantaneously by silhouette scale: Swarm (`10–30`) → Core (`3–5`) → Heavy Solo → Rare Filigree Elite (`1.52×`) → Super-Large Boss (`2.45×`).

## Texture & Material

- **Surface quality:** Tactile, physically grounded, and normal-mapped — never flat plastic CGI or procedural rainbow noise.
- **Material references:** Scuffed wet parking-deck concrete (`ref-05`, `ref-07`, `ref-31`), perforated hexagonal steel grating (`ref-18`), oxidized copper-rust & dark iron (`ref-36`), glossy porcelain-white ceramic (`ref-48`, `ref-74`), matte tailored technical fabric/carapace (`ref-51`, `ref-52`), brushed titanium alloy, frosted glass domes (`ref-70`, `ref-72`), and scraped oil-paint pigment (`ref-08`).
- **Finish:** Deliberate material contrast — matte concrete and architectural cloth (`roughness: 0.72–0.90`) juxtaposed against razor-sharp glossy ceramic helmets, mirror visors, and rain-wet specular puddles (`roughness: 0.08–0.18`).

## Emotional Register

Standing alone at 2:00 AM inside an abandoned, rain-slicked contemporary brutalist megastructure whose automated telemetry monitors are still quietly humming. The atmosphere is cool, poised, uncanny, and lethal: you feel like an elite industrial operative moving through an austere gallery-scale labyrinth where every fight is fast, kinetic, and permanent — leaving scraped pigment and scorched shadows on raw concrete — until the final breach opens out into blinding daylight, calm water, and open sky (`ref-71.jpg`).

## Design Principles

1. **Real Game, Never a Shader Demo** — Scanned normal-mapped PBR materials, dynamic shadows, and clean silhouettes carry the frame; procedural TSL shaders are cheap, restrained, and strictly earned (see [`DESIGN.md#dos-and-donts`](DESIGN.md#dos-and-donts)).
2. **Absolute Void Framing** — Playable terrain is 100% solid and opaque, dropping cleanly into matte `#000000` void (`ref-77.jpg`) so top-down ARPG readability is never compromised by translucent floors or background noise.
3. **Editorial Restraint, Kinetic Violence** — Architecture and HUD stay monochrome, clinical, and composed so combat impacts, arterial-crimson telegraphs, expressionist paint smears (`ref-08`), and 6-tier rarity drops hit with maximum contrast.
4. **Couture-Sci-Fi Silhouettes, Zero Medieval Tropes** — Lean, realistic proportions with distinct ceramic/matte/alloy material separation (`ref-48`–`ref-54`) and industrial acoustic/rail/pneumatic hardware; never chunky fantasy armor or swords.
5. **Logarithmic Precision in Motion** — Every UI transition, loader sweep, and camera settle follows smooth logarithmic easing (`expo.out`), with micro-glitch in menus kept subtle. In the world the broken signal follows principle 9.
6. **Detail and Grit, Drawn with a Line** *(owner, 30 December 2026)* — Principles from Moebius (thin ink contour, short hatching in the shade, large calm shapes), Syd Mead (exact machines whose polished panels mirror the lamps, warm against cold) and H. R. Giger (ribs, tendons and hoses that grow into machines and walls), lit by neon and by slow abstract pictures on screens, gates and landmarks. Never a copied work, never moving floors or walls.
7. **Hard Industrial Soldiers** *(owner, 30 December 2026)* — Minor enemies are built like the bosses: heavy layered outline, high collar, worn matt plates over cloth, one small hot lens, a cool rim light. Rank shows in the equipment, not in glow.
8. **Tilesets Stay Distinct** *(owner, 30 December 2026)* — Every Zone keeps its own colour, material and light. Detail and wear are set per Zone, never as one overlay for all.
9. **The Broken Signal** *(owner, 30 December 2026: "I want this look")* — The world is a picture whose transmission is failing. Bodies, screens, signs and the rim of the ground tear into slices, drag out in rows, part into two colours and fall back to dither and dead lines (references section 7). It is the first thing to look at when anything new is rendered.

## References

All **150 reference images** in `style-refs/` (cataloged in [`style-refs/NOTES.md`](style-refs/NOTES.md)), grouped by the design signal they contribute and linked directly to [`DESIGN.md`](DESIGN.md):

### 1. Hero Silhouette, Posture & Industrial Weapons (`DESIGN.md` → `3D Art Direction`, `{colors.ink}`, `{colors.accent.crimson}`)
- **`ref-01.jpg`**: Lean, gaunt, weathered human presence in dark rainwear; harsh monochrome rim light — anchors Unit K-04's realistic proportions and deadpan poise.
- **`ref-48.jpg`, `ref-54.jpg`**: Gloss-white spherical helmet, pitch-black reflective bubble visor, swept Sputnik wire antennae, asymmetric arterial-crimson right pauldron — direct blueprint for `heroMesh.ts` ceramic + alloy materials.
- **`ref-51.jpg`, `ref-52.jpg`, `ref-53.jpg`**: Matte-black sculpted athletic carapace with bronze/titanium seams, split charcoal coat-tails with crimson inner lining, contrasting alabaster-white lower legs, silver wrist cuffs — drives K-04's 3-material PBR split.
- **`ref-49.jpg`, `ref-50.jpg`**: Heavy industrial acoustic sonic pole-cannon (speaker cone, mixer faders, ochre/gunmetal housing, cyan arc emitters) — establishes zero-medieval industrial weapon language.

### 2. UI, Telemetry HUD, Typography & Intro (`DESIGN.md` → `Typography`, `Layout`, `Components`)
- **`ref-10.png`**: Pitch-black circular radar with 1px white ring, cardinal `N/E/S/W` ticks, and pinpoint motion trails — blueprint for `minimap.ts`.
- **`ref-11.png`**: Clinical Swiss monochrome data-matrix HUD (`Inter` + `IBM Plex Mono`, 1px hairline grids, tabular numerals, dot-matrix counters, zero bubbly gradients).
- **`ref-23.jpg`**: Pitch-black void with live animated 3D white splintered-Voronoi + radial tensile filaments behind crisp white editorial serif title (`Bodoni Moda`) — governs the Title Screen and `splintered_web` tileset.
- **`ref-30.jpg`**: Pure `#000000` hairline-framed panes, micro monospace labels, solid high-contrast redaction highlight pills, and hairline vector socket links — governs Inventory, Shop, and Dialog panels.
- **`ref-34.jpg`**: Gossamer parallel-curve moiré silk ribbons — governs the logarithmic rotating Intro Loader (`introLoader.ts`) and dodge/portal motion trails.
- **`ref-37.jpg`**: Diagonal crosshatched charcoal-and-silver backdrop with minimalist white oscillator waveform glyph — governs modal headers and pause/title atmosphere.
- **`ref-78.jpg`, `ref-79.jpg`**: Telemetry Broadcast micro-dot matrix, crimson bracketed header pills, 60-tick circular radar gauge, and chamfered dual-tone (`#FF2442` → `#18E0D0`) modal frames — governs `{components.modal-telemetry}` and `hud.css`.

### 3. Terrain Readability, Lighting & Surface Language (`DESIGN.md` → `Colors`, `Elevation & Depth`, `Shapes`)
- **`ref-77.jpg`** *(Critical Terrain Directive)*: 100% solid opaque richly textured ground plane framed by sculpted rims dropping into pure `#000000` matte void — killed translucent floors and undercity completely.
- **`ref-05.jpg`, `ref-07.png`, `ref-31.jpg`**: Corroded brutalist concrete, hairline-cracked matte slabs, and damp underground parking-deck concrete with numbered columns and cellular blue-white media walls — baseline for Poly Haven PBR surface sets.
- **`ref-06.png`, `ref-12.jpg`**: Pitch-black darkness pierced by blown-out white and arterial crimson light sources, vertical grainy specular streaks, and fine silver-halide film grain — governs chiaroscuro `KeyLight` (`hemiIntensity: 0.62`) and rain sheen.
- **`ref-08.jpg`**: Violent abstract-expressionist scraped pigment (crimson, emerald, chalk white, violet, black) — governs permanent floor combat paint splatter (`PaintLayer`).
- **`ref-14.jpg`, `ref-18.jpg`**: Stepped cantilevered brutalist terraces, hairline CAD ribs, and dual-scale wet hexagonal honeycomb steel grating — governs hex wall stepping and `GRATE` floors.
- **`ref-09.jpg`, `ref-17.jpg`, `ref-19.jpg`**: Monumental black-box rooms with giant backlit monochrome scanline walls, multi-panel lilac/ice-white bloom walls, and three-panel white triptychs reflecting in dark mirror floors.
- **`ref-15.jpg`, `ref-16.jpg`**: Shaved-head operators at angled modular patch-bay consoles under gooseneck task lamps inside a dark projection sanctuary — governs Outpost-04 Hub stations (`stationsView.ts`).
- **`ref-21.jpg`, `ref-22.jpg`, `ref-35.jpg`**: Voronoi ivory-bone ceramic lattices, Turing reaction-diffusion floor medallions, and counter-rotating grainy chromatic arc-rings — governs portals (`portalVortex.ts`), boss arenas, and high-tier relic emblems.

### 4. Regional Biome Ecosystems & Quality Benchmarks (`DESIGN.md` → `Five-Sector Regional Color Grading`)
- **`ref-02.jpg`, `ref-03.jpg`, `ref-04.jpg`**: Crimson/ice-cyan turbulence, deep cobalt vertical shaft, and sodium-amber/verdigris mullioned lightbox — atmosphere grading for Stacks, Tenement, and Foundry.
- **`ref-20.jpg`, `ref-28.jpg`, `ref-40.jpg`**: High-key alabaster white void (`#F4F4F6`) with stippled point-cloud contours, architectural vellum drafting schematics (black/crimson/cyan arcs), and frosted pale stone with molten gold circuit veins — governs Sector IV (`white_void`, `schematic_vellum`, `frost_monolith`).
- **`ref-25.jpg`, `ref-27.jpg`, `ref-29.jpg`, `ref-33.jpg`, `ref-36.jpg`, `ref-38.jpg`, `ref-39.jpg`**: Astrolabe obsidian rings (`astrolabe_abyss`), synaptic gold-sparked obsidian (`synaptic_cortex`), molten honey-gold dew (`amber_dew`), Prussian-blue cyanotype (`cyanotype_vault`), copper-rust ferrofluid waves (`ferrofluid_forge`), polarized ruby-turquoise crystal (`polarized_prism`), and gunmetal micro-tower density.
- **`ref-61.jpg`–`ref-64.jpg`**: Zone lighting and landmark quality bars (champagne-white ribbon sweeps, mirror-black armillary hall, deep teal wireframe telemetry tunnel, ember-cracked obsidian silhouette).
- **`ref-71.jpg`** *(Final End Game Scene)*: Monumental concrete hall pierced by towering split monoliths with concentric crimson-rimmed circular cutouts opening onto real daylight sky, calm water, green horizon, and birds — governs `wet_room_finale`.

### 5. Enemy Archetypes, Swarms & 6 Boss Types (`DESIGN.md` → `3D Art Direction`)
- **`ref-13.jpg`, `ref-24.jpg`, `ref-26.jpg`, `ref-32.jpg`**: Core visual triad — horizontally sheared monochrome humanoids, jagged black-and-white calligraphic filigree elites, translucent Fresnel milky-white medusa drones with 1px red CV tracking boxes, and symmetrical chrome-white Rorschach horned boss totems.
- **`ref-41.jpg`–`ref-47.jpg`**: Extended biome-matched roster — ultraviolet gallery performers, luminous wire-scribble phantoms, floating chrome mylar tripods, glass-canopy cortex walkers, scrap CRT-goggle automatons, projected shadow-double walkers, and surreal winged-eye swarms (`10–30` packs).
- **`ref-67.jpg`–`ref-70.png`, `ref-72.jpg`–`ref-76.jpg`**: High-voltage Tesla-coil zealots, four-armed seam-piped enforcers, hex-dome exo-troopers, glass-cylinder head-tank troopers, glass-domed cyber-skull husks, asymmetric chitin-visor stalkers, porcelain-plated androids, crimson-thread void mannequins, and bio-plated spiked berserkers.
- **`ref-55.jpg`–`ref-60.jpg`, `ref-65.jpg`, `ref-66.jpg`**: The 6 Boss archetypes (Ochre Biomechanical Sovereign, Cobalt Mechanical Leviathan, Chrome Swept-Fin Dreadnought, High-Voltage Ink Colossus, Four-Armed Masked Wraith, Pale Monochrome Sovereign) + dark-chrome End Boss with sweeping cleave ribbons, concentric halo charge rings, piercing beams, and ground lightning fissures (`ref-66.jpg` interaction choreography only).

### 6. Machine Bodies, Broken Signal and the White Hall *(owner, 30 December 2026)*

These seven lead for enemies, machines and the white Zones. Take the principle, never the figure.

- **Palettes must match** *(owner)*: a new model takes its colours from the palette of its Zone (`zonePalettes.ts`), only lighter or darker, whatever colours the picture has.
- **Not whimsical, not literal** *(owner)*: no skeletons, teeth, bones, drips or props that spell out a theme. The idea becomes an abstract hard shape: ribs turn into overlapping lamellae, a skull into a blank broken shell.

| Dark gloss | Workshop | Burnt face | Torn signal |
|---|---|---|---|
| ![ref-80](style-refs/ref-80.jpg) | ![ref-81](style-refs/ref-81.jpg) | ![ref-82](style-refs/ref-82.jpg) | ![ref-83](style-refs/ref-83.jpg) |

| White hall (white tilesets) | Porcelain and works (enemies) | Plated neck (enemies) |
|---|---|---|
| ![ref-84](style-refs/ref-84.jpg) | ![ref-85](style-refs/ref-85.jpg) | ![ref-86](style-refs/ref-86.jpg) |

- **`ref-86.jpg`** *(lead picture for enemies)*: a blank, cracked, pale head sunk forward on a neck of overlapping plates; plate edges bitten like bone; ribs of plate over dark cloth and webbing; ink contour of uneven weight and two or three flat steps of value.
- **`ref-85.jpg`, `ref-80.jpg`**: calm closed shells, white or black gloss; the detail gathers in the gaps (neck, shoulder, wrist, belly window). In the game they are cracked, stained and missing a piece.
- **`ref-81.jpg`**: hoses, corrugated tubes and cable bundles grow out of spine and joints; stencilled numbers; one projection lights the scene; one red object.
- **`ref-82.jpg`**: the face is a broken plate, embers along the break, one small hot lens, ash and thin smoke.
- **`ref-83.jpg`**: horizontal slices jump sideways, red and cyan apart, on black. Only on screens and in short moments (entrance, death, warp), never resting over the whole picture.
- **`ref-84.jpg`**: white Zones are pale lit haze and enamel, thin black lines, one huge black mirror body, one red point, a disc of white light in the floor. Black furniture there is gloss, never brown or grey.

### 7. The Broken Signal *(owner, 30 December 2026: "I want this look", "reference them heavily when rendering new stuff")*

| Row smear | Torn outline | Edge of the data | Melted slices | Dither |
|---|---|---|---|---|
| ![ref-93](style-refs/ref-93.jpg) | ![ref-92](style-refs/ref-92.jpg) | ![ref-100](style-refs/ref-100.jpg) | ![ref-91](style-refs/ref-91.jpg) | ![ref-87](style-refs/ref-87.jpg) |

| Burnt horizon | Lost channel | Quiet tracking | Torn sign | Shifted panels |
|---|---|---|---|---|
| ![ref-88](style-refs/ref-88.jpg) | ![ref-89](style-refs/ref-89.jpg) | ![ref-90](style-refs/ref-90.jpg) | ![ref-94](style-refs/ref-94.jpg) | ![ref-96](style-refs/ref-96.jpg) |

| Overgrown figure | Striped symmetry | Four ways to come apart | Overloaded altar (order only) |
|---|---|---|---|
| ![ref-95](style-refs/ref-95.jpg) | ![ref-97](style-refs/ref-97.jpg) | ![ref-98](style-refs/ref-98.jpg) | ![ref-99](style-refs/ref-99.jpg) |

How it is built, from calm to violent:

| Level | Where | What it does | References |
|---|---|---|---|
| Rest | screens, dark walls, light walls | scan lines, pale blocks in rows, one jittering trace | 90, 89 |
| Frayed | rim of the walkable ground, gates, signs | the edge breaks into short streaks of the Zone light | 100, 88, 94 |
| Torn | enemy entrance, stagger, death; apparitions | slices jump, rows drag out, two colours part at the seams | 92, 93, 91, 96 |
| Lost | boss phase, warp, K-04 near death | large panels shift, dither, black | 87, 89, 98 |

Rules:

- **Colours stay in the palette.** The two parted colours are `light` and `accent` (or `metal`) of the Zone, never free magenta and green. Crimson and cyan stay with K-04, warnings and the interface.
- **The middle stays sharp.** Damage starts at an edge and runs one way. A body can always be read, and hit boxes, warnings, loot and text are never torn.
- **Still first, short second.** Damage that rests is baked or frozen. Movement comes in bursts under 0.4 s with long pauses, never more than three changes of brightness a second, and *Reduce flashing* and *Reduced motion* show the still state.
- **Never over the whole picture at rest.** No permanent colour fringe, noise sheet or screen shake.

### 8. The Six Dreamt Looks *(owner, 30 December 2026: "these are the looks I am dreaming of")*

| ![ref-101](style-refs/ref-101.jpg) | ![ref-102](style-refs/ref-102.jpg) | ![ref-103](style-refs/ref-103.jpg) |
|---|---|---|
| ![ref-104](style-refs/ref-104.jpg) | ![ref-105](style-refs/ref-105.jpg) | ![ref-106](style-refs/ref-106.jpg) |

These six outrank every older reference where they disagree. Shared by all six: **black takes at least half of the picture; one subject; light sits on edges; the damage starts at the body and runs outwards in rows; at most two temperatures of light.** Editable Blender studies live in `assets-src/looks/`.

### 9. Painted Light, Ink Line, Bone and Metal *(owner, 30 December 2026)*

| ![ref-107](style-refs/ref-107.jpg) | ![ref-108](style-refs/ref-108.jpg) | ![ref-109](style-refs/ref-109.jpg) | ![ref-110](style-refs/ref-110.jpg) | ![ref-111](style-refs/ref-111.jpg) |
|---|---|---|---|---|
| ![ref-112](style-refs/ref-112.jpg) | ![ref-113](style-refs/ref-113.jpg) | ![ref-114](style-refs/ref-114.jpg) | ![ref-115](style-refs/ref-115.jpg) | ![ref-116](style-refs/ref-116.jpg) |
| ![ref-117](style-refs/ref-117.jpg) | ![ref-118](style-refs/ref-118.jpg) | ![ref-119](style-refs/ref-119.jpg) |

| Use for | Take | From |
|---|---|---|
| Enemies and NPCs | interlocking plates, uneven ink contour, hatching only in hollows, thin bright seams, open works at jaw and joints | 114, 119, 116 |
| Dark Zones | almost all black, one large warm lamp, one coloured haze, one thin tube, wet ground that repeats them | 107, 111 |
| Hot Zones | the ground is the lamp; cold gloss bodies carry its glow along their underside | 109, 117 |
| White Zones | pattern so fine that it reads as air, one dark gloss body | 106, 108 |
| Apparitions, screens | the picture leaves its panel as torn light; only drawn lines remain | 118, 112 |
| Gates, chests, weapons | dense ribs around a frame, knuckle joints, pipes under the rim | 119 |

### 10. Machine Characters *(owner, 30 December 2026)*

| ![ref-120](style-refs/ref-120.jpg) | ![ref-121](style-refs/ref-121.jpg) | ![ref-122](style-refs/ref-122.jpg) | ![ref-123](style-refs/ref-123.jpg) |
|---|---|---|---|
| ![ref-124](style-refs/ref-124.jpg) | ![ref-125](style-refs/ref-125.jpg) | ![ref-126](style-refs/ref-126.jpg) |

Detail sits at face, neck and joints; shells stay large and calm. **White Zones follow `ref-123` first:** porcelain, dark seams, one cyan lens, little magenta. Dark neon Zones follow `ref-120`, heavy enemies the silhouette of `ref-125`, worn faces and cables `ref-126`.

### 11. Black Architecture and Data Halls *(owner, 30 December 2026)*

| ![ref-127](style-refs/ref-127.jpg) | ![ref-128](style-refs/ref-128.jpg) | ![ref-129](style-refs/ref-129.jpg) | ![ref-130](style-refs/ref-130.jpg) | ![ref-131](style-refs/ref-131.jpg) |
|---|---|---|---|---|
| ![ref-132](style-refs/ref-132.jpg) | ![ref-133](style-refs/ref-133.jpg) | ![ref-134](style-refs/ref-134.jpg) | ![ref-135](style-refs/ref-135.jpg) | ![ref-136](style-refs/ref-136.jpg) |

| Use for | Take | From |
|---|---|---|
| Halls and floors | huge smooth slabs, a thin white line at the foot of the wall, stains, dull reflections | 131, 129 |
| Walls and the rim of the map | dense broken vertical parts, torn tops, one crack of light | 132, 127 |
| Gates and white Zones | tubes in pairs at strict distances, all lines run to one point | 133, 127 |
| Colour of a whole Zone | one haze, black masses, one signal colour in thin strips | 128, 130, 136 |
| Tenements | patched boxes, cables, one single sign | 136 |
| Light walls, machine cores | dots on crossing curves; light only in the grooves | 134, 135 |

### 12. Painted Ruins, Dark Glass and Exact Dots *(owner, 30 December 2026: "keep and use", "palette needs correction")*

| ![ref-137](style-refs/ref-137.jpg) | ![ref-138](style-refs/ref-138.jpg) | ![ref-139](style-refs/ref-139.jpg) | ![ref-140](style-refs/ref-140.jpg) | ![ref-141](style-refs/ref-141.jpg) |
|---|---|---|---|---|
| ![ref-142](style-refs/ref-142.jpg) | ![ref-143](style-refs/ref-143.jpg) | ![ref-144](style-refs/ref-144.jpg) | ![ref-145](style-refs/ref-145.jpg) | ![ref-146](style-refs/ref-146.jpg) |
| ![ref-147](style-refs/ref-147.jpg) | ![ref-148](style-refs/ref-148.jpg) | ![ref-149](style-refs/ref-149.jpg) | ![ref-150](style-refs/ref-150.jpg) | |

**Main palette** *(owner)*: the palettes of all Sectors and Zones taken together (`MAIN_PALETTE` in `src/game/view/level/harmony/zonePalettes.ts`, derived, no colours of its own). A thing that stands in one Zone keeps to that Zone; a thing met everywhere keeps to the main palette.

**Palette rule from these pictures:** the material is black, grey or cold slate; colour comes from light. Concrete, steel and floors carry no brown or beige of their own outside the rust, resin and amber Zones of Sector II. A Zone shows its two hues as light on that grey.

| Use for | Take | From |
|---|---|---|
| Colour of a whole Zone | black masses, one lit haze behind them, a second hue only where it meets the ground | 137, 140, 143 |
| Gates, travel, loading | everything runs to one pale opening | 142, 150, 138 |
| Towers beyond the walls | stacked decks and upright strokes, cut off by the dark | 148, 143, 140 |
| Ferrofluid, resin, dark glass | black bodies, colour only at the edge | 141, 145 |
| Bosses and landmarks | symmetric ribs under one cold arc | 147 |
| Apparition, torn signal | edges split into the colours of the Zone | 144 |
| Light walls, scans, traces | exact dots and hair lines, grey first | 149, 139, 146 |

### Owner's ten answers *(30 December 2026, binding)*

| Question | Answer |
|---|---|
| Where the broken signal appears | screens, signs and gates, enemies, and the edges of the map; not floors and walls everywhere |
| How often | always slightly frayed, violent in short moments (entrance, hit, death) |
| Colours when it tears | only the palette of the Zone |
| 3D models | real materials with ink lines and flat shadows |
| Lead picture for enemies | a different one per Sector |
| How human | a human outline, but nobody inside |
| Horror | cold and uncanny, no flesh |
| Human faces on screens and walls | yes, newly generated and always damaged |
| White Zones | almost empty and clean, with one huge black object |
| Disliked most, and first step | enemies and NPCs; first finish one complete Zone |

## Anti-References

- **`style-refs/anti-01-waving-shader-slop.jpg`** *(Owner note: "the blue waving stuff is utterly silly" / "simplify drastically and make it MUCH more tasteful and stylish, this all looks like slop — this should be a real game, not a shader demo")*:
  - **Reject completely:** Waving blue/cyan procedural ribbons floating across the camera, gaudy rainbow/animated noise across playable floors and walls, chunky glowing disc ground reticles, and low-poly faceted cartoon silhouettes.
- **No Translucent Floors or Undercity Bleed:** Owner explicitly killed translucent floors with a visible city underneath — it destroys spatial clarity. All walkable floors are 100% solid opaque; all exterior void is pure `#000000`.
- **No Cartoon or Medieval Fantasy Assets:** Zero rounded toy proportions, zero swords, shields, axes, or medieval armor silhouettes.
- **No Blurry/Washed-Out Rendering:** Never wash out shadows with high ambient hemisphere fill (`1.15` flat grey), cloudy fog/haze overlay sheets, resting chromatic aberration, or half-res blurry FXAA on high tiers.
- **No Generic Neon-Purple SaaS / Mainstream Sci-Fi Clichés:** Zero rounded pill cards, drop-shadow neon glow boxes, glossy plastic futuristic armor, clean sterile spaceship panels, glowing blue power-tubes, or glitch without a source and a limit (principle 9 and references section 7 say where it belongs). Leave mainstream sci-fi behind in favor of harsh, weathered, tactile brutalist grit (`Collex-2hx`).
- **No Early Meta-Fiction / Film-Set Framing:** Zero "movie", "cut", "take", "director", or "greenroom" references anywhere in UI or Sectors I–II.

## Agent Instructions

When making any visual, lighting, shader, material, asset, or UI decision in Collex:

1. **Read `MOOD.md` for feel, then `DESIGN.md` for exact tokens.** Never invent arbitrary hex colors, border radii, or fonts — bind to `DESIGN.md` tokens (`{colors.void}`, `{colors.accent.crimson}`, `{colors.accent.cyan}`, `{colors.rarity.*}`, `Bodoni Moda` / `Inter` / `IBM Plex Mono`).
2. **Test every 3D addition against `anti-01-waving-shader-slop.jpg`.** If a shader makes a room look like a trippy tech demo instead of a dark, tactile, readable top-down sci-fi ARPG, cut it or dial it back by 80%. Prefer scanned CC0 Poly Haven / ambientCG normal-mapped PBR + dynamic PCF shadows over procedural surface noise.
3. **Protect figure-ground contrast.** Keep walkable floors grounded and darker than combat telegraphs, keep exterior voids pure `#000000`, and ensure K-04's glossy ceramic helmet + crimson pauldron and every enemy role silhouette read instantaneously from top-down camera distance.
4. **Respect the owner sign-off gate.** Agents never self-approve look-and-feel changes (`GAME.md` Review rule); always capture fixed-camera screenshots and verify on `?forceWebGL=1` before presenting changes.
