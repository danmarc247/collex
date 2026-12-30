# Style Reference Notes

Internal visual direction log for Collex. Do not link from README.md.

## `ref-01.jpg` — Character Inspiration (Unit K-04)
- **Subject:** Shaved head, gaunt weathered human face with light stubble, haunted/deadpan gaze.
- **Mood & Treatment:** High-grain monochrome, stark pitch-black negative space cutting the frame, figure seen through translucent sheer/plastic drapery.
- **Game Translation:** Move K-04 away from bulky/cartoonish armored silhouettes toward a lean, gaunt, shaved-head human figure in dark industrial rainwear / translucent wet-sheen coat or poncho with harsh rim lighting and quiet, unsettling presence.

## `ref-02.jpg`, `ref-03.jpg`, `ref-04.jpg` — Skybox & Atmosphere Styles
- **`ref-02.jpg` (Crimson / Ice-Cyan Turbulence):** Painterly, billowing fluid/smoke clouds swirling between luminous pale ice-cyan and deep arterial crimson/magenta. Great for `stacks` / high-intensity sectors.
- **`ref-03.jpg` (Deep Cobalt & Vertical Shaft):** Dark midnight-blue/electric-cyan storm cloud bank with a single piercing vertical searchlight beam cutting down into darkness. Great for `tenement` / rain-soaked night sectors.
- **`ref-04.jpg` (Sodium Amber / Dark Verdigris Lightbox):** Warm ochre/amber and dark oxidized teal/umber swirling clouds segmented behind bold black architectural mullions and frosted cyan-grey side panels. Great for `foundry` and `hub` (and doubles as wet-floor reflection + deep chasm backdrop).
- **Game Translation:** Use domain-warped TSL cloud shaders + vertical light shafts + optional architectural mullion framing in the undercity void/skybox AND feed matching environment reflections into the wet hex floors so the sky palette lives in every puddle.

## `ref-05.jpg`, `ref-06.png`, `ref-07.png`, `ref-08.jpg` — Texture & Surface Language
- **`ref-05.jpg` (Corroded Brutalist Concrete):** High-contrast distressed monochrome wall/slab texture with harsh black oil stains, bleached mineral grit, vertical drips, and raw collage/formwork decay.
- **`ref-06.png` (Dark Scratched Filament / Rain Specular):** Pitch-black surface/space crossed by faint icy blue-white diagonal light filaments and falling vertical micro-streaks. Ideal for wet metallic sheen, rain/atmosphere streaks, and dark glass/emissive overlays.
- **`ref-07.png` (Hairline-Cracked Matte Concrete/Plaster):** Restrained pale grey raw concrete veined with crisp dark branching cracks. Ideal for clean architectural hex slabs and hub surfaces so combat paint and light pop sharply against them.
- **`ref-08.jpg` (Violent Mixed-Media Paint Splatter):** Abstract-expressionist smeared & scraped pigment (arterial crimson, acid emerald green, chalk white, dusty rose, deep violet, black strokes). Direct blueprint for Collex's permanent floor combat splatter and weapon trail brushes.

## `ref-09.jpg` — Room Feeling & Spatial Scale
- **Composition:** Monumental monochrome black-box performance/installation space — a massive, blindingly crisp white/silver backlit wall displaying fine vertical scanline/moiré interference patterns and stark geometric dark vertical bars.
- **Scale & Silhouettes:** Lone dark figure dwarfed by the immense light-wall; minimal matte-black PA speaker stacks, floor wedges/monitors, and overhead ceiling rig lights in deep shadow.
- **Game Translation:** Rooms should feel stark, clinical, monumental, and theatrical — pitch-black architectural framing punctuated by giant humming vertical-scanline monochrome light walls / telescreens, letting lone silhouettes and violent splashes of color (`ref-08`) hit with extreme contrast.

## `ref-10.png`, `ref-11.png` — UI & Typography Style
- **`ref-10.png` (Circular Telemetry Radar):** Pitch-black circular frame with a razor-thin 1px crisp white ring, tiny cardinal ticks (`N`, `E`, `S`, `W`), and fine vector motion trails terminating in pinpoint white glowing dots. Ideal blueprint for the circular minimap/radar.
- **`ref-11.png` (Clinical Swiss / Scientific Data-Matrix HUD):** Stark monochrome (`#000` / `#fff` / neutral grey `#888`), 1px hairline grids, zero cheesy neon-glow borders or beveled gradients. Micro-telemetry widgets: dot-matrix counters, vertical bar histograms, waveform strips, barcode dividers, hex/binary readouts (`bc e5 c5 f7`), ultra-light large tabular numerals (`33 369` / `26 cpm`), and minimal timestamps (`now 2.6 s`).
- **Google Fonts Match:**
  - **Ultra-light Swiss Sans (numerals & headers):** `Inter` (weights `200`, `300`, `400`, `500`, `font-variant-numeric: tabular-nums`) or `IBM Plex Sans` (`200`, `300`, `400`).
  - **Technical Monospace (telemetry, hex, labels, timers):** `IBM Plex Mono` (`300`, `400`, `500`) — matches the exact crisp scientific proportions of `ref-11.png`.

## `ref-12.jpg` — Lighting & Contrast Impression
- **Palette & Contrast:** Overwhelming pitch-black darkness (`#000`) pierced only by stark blown-out white and deep arterial crimson light sources.
- **Optical Feel:** Long vertical grainy light streaks / rain-curtain specular smears above and below every bright point, textured with fine analog silver-halide film grain (avoiding smooth/plastic CGI glow).
- **Game Translation:** Deepen shadows and drop ambient fill so unlit hexes fall into near-black; let harsh white and crimson practicals cast grainy vertical light shafts / wet-floor specular streaks with tight wall occlusion.

## `ref-13.jpg` — Enemy Visual Language
- **Subject & Treatment:** High-contrast monochrome human figures emerging from pitch-black shadow, sheared into offset horizontal slices (VHS/signal displacement bands) with closed/erased features and stark chiaroscuro lighting.
- **Game Translation:** Desaturate enemy materials into stark silver/charcoal/pitch-black chiaroscuro with real-time TSL vertex horizontal-band shear glitches (subtle idle drift, violent displacement spikes when taking hits, staggering, or attacking) so enemies read immediately as uncanny, glitched figures against the dark architecture.

## `ref-14.jpg` — Level Structures & Architectural Geometry
- **Geometry:** Isometric architectural wireframe of stepped diagonal vaults, cantilevered brutalist terraces, and hexagonal/polygonal tunnel sections over matte `#111` charcoal-black.
- **Game Translation:**
  - Step hex wall heights progressively away from room interiors (terraced brutalist profiles rather than uniform flat walls).
  - Add crisp hairline architectural wireframe / CAD structural ribs on distant undercity structures, vault ceilings/frames, and recessed wall seams (fitting seamlessly with our true hex prism geometry).

## `ref-15.jpg` — Characters / Hub Operators & Consoles
- **Subject:** Shaved-head technician wearing dark-rimmed glasses, hunched over a tangled analog modular patch-bay rack lit by a small gooseneck work lamp and pinpoint white LED matrices, surrounded by pitch-black shadow.
- **Game Translation:** Style Greenroom-04 hub operators (Merchant-09, Gaffer, Script Supervisor, Dubbing Booth) as stark monochrome technicians behind angled modular patch-bay consoles with looping patch cables, crisp pinpoint LED grids, and tight focused gooseneck task lighting.

## `ref-16.jpg` — Hub Scene & First Quest Sanctuary (`Greenroom-04`)
- **Atmosphere:** Pitch-black immersive projection-mapping installation — dark silhouetted figures standing on a glossy dark floor crossed by flowing luminous cyan/white light-river streams, surrounded by towering walls shimmering with vertical cascading cyan light waterfalls, sweeping emerald-cyan ribbon arcs, and dense blooming clusters of magenta, rose, and gold particles.
- **Game Translation:** Transform `Greenroom-04` from a fluorescent beige breakroom into a breathtaking dark projection sanctuary: pitch-black mirror-wet hex floor with flowing cyan light-river shaders, hub walls carrying vertical cascading light waterfalls + glowing magenta/gold particle clusters, and operators/K-04 reading as crisp dark silhouettes against the luminous projection walls.

## `ref-17.jpg` — Level Landmark Feeling (Glowing Bloom Panel Walls)
- **Atmosphere:** Pitch-black room dominated by tall, thin-mullioned multi-panel backlit projection walls covered in dense, shimmering organic particle/blossom clusters in cool lilac, electric periwinkle blue, ice-white, and pale gold, with actors silhouetted cleanly in pure black against the glow.
- **Game Translation:** Use tall segmented projection-wall panels (telescreens / room focal walls) in selected chambers that alternate between stark monochrome scanline walls (`ref-09`) and luminous cool-lilac/periwinkle/ice-white blooming particle-cluster walls (`ref-17`), giving procedural hex sectors unforgettable visual landmarks and dramatic silhouette backlighting.

## Regional Hex Tileset Architecture (Owner Requirement)
- Every region/sector must have its own **distinct visual tileset** (not a uniform recolor of one wall/floor look), driven by a modular tileset registry (`tilesets.ts`) defining floor treatment, stepped hex wall geometry/shader, skybox/chasm backdrop, landmark projection walls, and lighting contrast:
  1. **Hub (`Greenroom-04` — Projection Sanctuary):** `ref-16` + `ref-15` — mirror-black floor with flowing cyan light rivers, cascading waterfall/blossom projection walls, modular patch-bay consoles & gooseneck task lamps.
  2. **Tenement (`Tenement Row` — Corroded Noir / Cobalt Rain):** `ref-03` + `ref-05` + `ref-06` + `ref-12` — high-contrast corroded monochrome concrete, pitch-black shadows with stark white/crimson vertical light streaks, deep cobalt storm chasm + vertical beam.
  3. **Foundry (`Foundry Vaults` — Hairline Brutalist / Sodium Lightbox):** `ref-04` + `ref-07` + `ref-09` — pale hairline-cracked architectural slabs, monumental monochrome vertical-scanline light walls, sodium-amber & dark-verdigris mullioned lightbox sky.
  4. **Stacks (`The Stacks` — CAD Wireframe Vault / Bloom & Ink Chasm):** `ref-02` + `ref-14` + `ref-17` — stepped brutalist CAD-wireframe hex terraces over `#111`, billowing crimson/ice-cyan ink-cloud chasm, multi-panel lilac/periwinkle bloom projection walls (cycling tileset variants on deeper floors).
  5. **Extensible for additional regional tilesets** as more sectors/acts are added.

## `ref-18.jpg` — Walking Through a Scene (Honeycomb Grate & Rain Curtain)
- **Visual:** Dark, wet perforated **hexagonal honeycomb steel grating** with crisp silver-grey specular rims receding into pitch-black shadow, veiled by sweeping curtains of bright silver-white rain streaks.
- **Game Translation:** Upgrade `GRATE` and industrial dark hex floors with a crisp dual-scale hexagonal honeycomb specular mesh (macro hex tile + fine micro-honeycomb perforation lattice catching specular rain light), paired with high-contrast silver rain curtains that pop cleanly against the pitch-black background.

## `ref-19.jpg` — Overall Mood (Triptych Silhouette & Mirror Floor)
- **Visual:** Giant three-panel blinding ice-white backlit triptych screens divided by pitch-black mullions, casting crisp reflections onto a dark glossy mirror floor, with stark pure-black silhouettes dissolving into drifting flocks of black particle fragments, and a faint whisper of deep violet light in the overhead ceiling truss.
- **Game Translation:** Use pure-white backlit triptych monolith screens with drifting black-fragment silhouettes as landmark focal walls, keep wet floors dark and mirror-reflective so bright walls cast crisp vertical reflections, and let defeated/dissolving enemies scatter into stark dark particle flocks alongside the expressionist paint smears.

## `ref-20.jpg` — "Mood White" (Alabaster Point-Cloud Regional Tileset)
- **Atmosphere:** High-key, blindingly clean pure-white architectural space (`#f4f4f6` / `#ffffff`) inhabited by delicate cellular/hexagonal point-cloud structures and stippled dotted trajectories in dusty magenta, olive-ochre, and slate-teal.
- **Game Translation:** Dedicated **"White Void / Bleach" regional tileset** (e.g. rotating into `The Stacks` floors and high-contrast chambers): bright alabaster-white hex floor slabs with crisp hairline cracks (`ref-07`), white atmospheric fog, point-cloud stippled wall/chasm formations in muted magenta & ochre, and stark pitch-black silhouettes for K-04, sheared enemies, and violent paint smears.

## `ref-21.jpg` — Organic / Generative Cellular Structures
- **Visual:** Generative cellular/Voronoi coral-bone lattices evolving from sparse black node-and-edge wireframes to porous matte grey webs to glossy wet ivory/bone-ceramic perforated organic sculptures.
- **Game Translation:** Use procedural cellular/Voronoi-perforated ivory-bone ceramic columns, organic archway props, and node-graph wireframe sculptures as signature landmarks in organic/biomechanical chambers and the White Void / deep Stacks tilesets (TSL cellular pore displacement/alpha + glossy ceramic clearcoat sheen).

## `ref-22.jpg` — Ornamental Pattern Language (Reaction-Diffusion / Turing Medallions)
- **Visual:** Circular Turing / reaction-diffusion cellular labyrinth overlaid with sweeping white branching tendril lines, transitioning smoothly across cobalt blue, emerald green, and bright ochre-gold.
- **Game Translation:** Use procedural TSL reaction-diffusion / contour-labyrinth medallions as floor inlays at sector gates, hub centerpieces, boss arenas, and shrine/anchor rooms — plus subtle ornamental badges for Tier 4–6 relics, Lens Gems, and Cue Cores.

## `ref-23.jpg` — Title Screen & "Splintered Web" Map Tileset (IMPORTANT)
- **Visual:** Pitch-black void containing a dense, eerie, organic 3D shattered-Voronoi / spiderweb tensile wireframe structure in crisp glowing white, shooting long taut radial structural filaments outward toward the edges of the frame.
- **Typography:** Bold, crisp white high-contrast editorial serif (`Newsreader` / `Playfair Display` on Google Fonts) centered over the live 3D sculpture, paired with minimal uppercase `IBM Plex Mono` micro-links in the corners.
- **Game Translation:**
  - **Title Screen:** Replace the static title overlay backdrop with a **live, animated, breathing 3D splintered-Voronoi + radial filament WebGPU/TSL sculpture** that morphs, pulses, and responds eerily in real time behind the crisp `COLLEX` title.
  - **Map Tileset ("Splintered Web / Tensile Void"):** Add a dedicated eerie animated regional tileset with pitch-black void, taut white radiating tensile filaments spanning chasms, and animated breathing Voronoi fracture-web wall & floor shaders.

## `ref-24.jpg` — Elite / Boss Enemy Ornament & Silhouette
- **Visual:** Expressive, contorted monochrome human figure in pitch-black darkness, entwined with razor-sharp, high-contrast black-and-white ornamental ink/biomechanical filigree ribbons and jagged floating shell shards.
- **Game Translation:** Distinguish Elite enemies and Bosses (`Director's Understudy`) by orbiting jagged stark-white/black calligraphic filigree ribbon arcs and sharp graphic contour overlays around their sheared monochrome silhouettes (`ref-13`).

## `ref-25.jpg` — "Observatory / Astrolabe Abyss" Regional Tileset
- **Visual:** Deep hexagonal/polygonal vortex tunnel framed by crisp hairline white astrolabe rings, radial triangulation rays, pinpoint node constellations, and fine telemetry numerals (`1010mb`, `2π × 1000`), set against a split painterly cloud/canyon chasm of deep cerulean-violet and warm ochre-amber with drifting white silhouette flocks.
- **Game Translation:** Dedicated **"Astrolabe / Observatory" regional tileset** — dark slate/obsidian hex tiles etched with crisp concentric white geometric arcs & radial triangulation hairlines, split cerulean-violet / golden-ochre cloud chasm below, and drifting white aerial silhouettes.

## `ref-26.jpg` — Floating / Bioluminescent Enemy Archetype (`Gaffer Drone` / Anomaly)
- **Visual:** Translucent milky-white and ice-blue bioluminescent medusa/jellyfish organism undulating in abyssal blue-black darkness, with crisp glowing Fresnel bell rims, a bright pinpoint star-flare core, and thin 1px red computer-vision tracking bounding boxes overlaid on its anatomy.
- **Game Translation:** Transform `gaffer` floating enemies into pulsing translucent Fresnel-rimmed ghost-white medusa anomalies (GPU vertex bell undulation + additive milky core + floating 1px red telemetry lock-on boxes), giving the enemy roster three completely distinct visual archetypes (`ref-13` sheared humanoids, `ref-24` filigree elites/bosses, `ref-26` translucent medusa anomalies).

## Enemy-to-Tileset Matching (Owner Requirement)
- Enemies visually adapt to match the active regional tileset (both archetype styling and material shader response):
  - **Corroded Noir / Cobalt Rain (`tenement`):** Horizontally-sheared monochrome humanoids (`ref-13`) + translucent ghost-white medusa drones with red CV tracking boxes (`ref-26`).
  - **Hairline Brutalist / Sodium Lightbox (`foundry`):** High-contrast stark chiaroscuro sheared figures (`ref-13`) + black-and-white ornamental filigree Elites & Boss (`ref-24`).
  - **Splintered Web / Tensile Void (`stacks` variant A):** Tensile-web fractured silhouettes + filigree Elites (`ref-24`).
  - **Bloom Gallery (`stacks` variant B):** Pure pitch-black backlit silhouettes (`ref-17`/`ref-19`) + translucent bioluminescent medusa swarms (`ref-26`).
  - **White Void / Point-Cloud (`stacks` variant C):** Stark pitch-black ink silhouettes + calligraphic filigree (`ref-24`) contrasting sharply against blinding white floors (`ref-20`).
  - **Observatory / Astrolabe Abyss (`stacks` variant D):** Translucent ice-white medusa anomalies with red tracking boxes (`ref-26`) + stark monochrome sheared figures (`ref-13`).

## `ref-27.jpg` — "Synaptic Cortex / Bioluminescent Vault" Regional Tileset
- **Visual:** Deep obsidian darkness studded with iridescent chromatic bokeh orbs (amber, cyan, emerald, ruby) carrying faint horizontal optical streaks, dark glossy folded organic ridges dusted with warm gold micro-sparks, and crisp glowing white synaptic node-and-edge constellation webs bridging across the space.
- **Game Translation:** Dedicated **"Synaptic Cortex" regional tileset** — obsidian glossy folded hex floors with warm gold micro-spark clusters, glowing white synaptic node-graph filaments spanning hex chambers, iridescent chromatic floating orbs in the chasm, and bioluminescent medusa (`ref-26`) + filigree (`ref-24`) enemies.

## `ref-28.jpg` — "Schematic Drafting / Architectural Vellum" Regional Tileset
- **Visual:** Crisp pure-white drafting-paper space (`#fafafa`) inked with razor-thin multi-color architectural/biomechanical CAD schematics — black graphite geometry, fine crimson & cyan projection arcs, radial measurement rays, concentric compass rings, and delicate technical annotation lines.
- **Game Translation:** Dedicated **"Schematic / Drafting" regional tileset** — bright architectural-vellum hex floor etched with fine black/crimson/cyan geometric arcs & projection rays, crisp black-ink wall edges (`#111`) on white slabs, and stark dark-ink/filigree enemies (`ref-24`) moving across a living blueprint.

## `ref-29.jpg` — "Amber Dew / Golden Spore" Regional Tileset
- **Visual:** Warm macro-organic world bathed in molten honey-gold, sodium-amber, and deep espresso-black shadow — glossy refractive amber dew spheres, radial golden spore filaments, and luminous warm bokeh orbs floating in darkness.
- **Game Translation:** Dedicated **"Amber Dew" regional tileset** — dark glossy resin/amber hex floors with warm gold cellular highlights, espresso-black walls catching molten amber rim light, drifting golden bokeh orbs & spore-filament clusters in the chasm, paired with golden-rimmed translucent medusa (`ref-26`) and dark silhouette enemies.

## Complete Per-Tileset Ecosystem Mandate (Owner Requirement)
Every regional tileset owns its **entire visual ecosystem** — never just a wall/floor color swap:
1. **Architecture & Shaders:** Custom hex floor treatment, stepped hex wall profile/material, skybox/chasm backdrop, and lighting contrast/grain.
2. **Furniture & Props:** Tileset-specific sculptural props, landmarks, and focal walls (modular racks, scanline walls, bloom panels, Voronoi coral-bone columns, tensile filaments, astrolabe rings, synaptic clusters, resin dew pillars, drafting markers).
3. **Enemies:** Visually matched enemy archetypes & shaders per tileset (`ref-13`, `ref-24`, `ref-26`, high-contrast ink silhouettes).
4. **Friends, Machines, Portals & Shops:** Tileset-specific variations of portals (e.g., `ref-22` Turing/reaction-diffusion medallions), machines/consoles (`ref-15`), friendly NPCs/operators, and shop/station silhouettes.

## `ref-30.jpg` — Dialog, Inventory & Telemetry UI Language
- **Visual:** Pitch-black spatial panes framed by razor-thin 1px white hairlines, populated with tiny crisp white monospace text fragments, sharp crimson / cyan / violet / cobalt highlight-block pills (redaction tags), and delicate faint white vector web lines linking related nodes.
- **Game Translation:** Style Inventory, Shop, Telemetry Log, and Conversation dialogs as pure `#000` hairline-framed panes with `IBM Plex Mono` micro-type, crisp solid-color highlight tag pills for item tiers/affixes/redactions, and hairline vector links connecting Tier 5–6 socketed Frame / Lens Gem / Cue Core slots.

## `ref-31.jpg` — "Sub-Deck / Concrete Media-Wall" Typical Tileset
- **Visual:** Raw underground parking-deck concrete (yellow-banded numbered structural columns like `5`, exposed overhead piping, damp scuffed concrete floor) contrasted against a massive floor-to-ceiling glowing cellular ice-blue/white LED media wall casting wet cyan-green specular reflections across the concrete.
- **Game Translation:** Grounded urban-brutalist baseline for `tenement` / `sub-deck` sectors — damp scuffed concrete hex floors, numbered yellow-band structural hex columns, exposed pipe props, and glowing cellular blue-white media walls spilling reflections onto wet concrete.

## Texture & Art Sourcing Guidance (Owner Note)
- Procedural TSL shaders + CC0 public texture archives (ambientCG, etc., logged in `assets-src/SOURCES.md`) are the foundation.
- Selective, careful use of bespoke art generation (`image-generator`) is approved where abstract generative textures/projection murals add unique visual punch without bloating download size or hurting consistency.

## `ref-32.jpg` — Boss / Heavy Enemy Archetype (Symmetrical Rorschach Horned Totem)
- **Visual:** Symmetrical high-contrast black-and-white Rorschach biomechanical horned skull totem floating in `#000`, with swept chrome-white antlers/horns and etched monochrome ink-and-halftone texture.
- **Game Translation:** Give `understudy` bosses and heavy bruiser elites a dramatic symmetrical horned chrome-white crown/headpiece and stark high-contrast xeroxed Rorschach monochrome shading so bosses immediately tower as mythic monochrome totems in darkness.

## `ref-33.jpg` — "Cyanotype / Cobalt Photogram" Surface & Tileset Style
- **Visual:** Analog Prussian-blue / deep cobalt cyanotype photogram texture with rough, hand-exposed chalk-white polygonal/hexagonal cell borders framing velvety indigo-blue fibrous voids.
- **Game Translation:** Use as an analog cyanotype floor/wall material variant (deep Prussian-blue hex cavities with textured chalk-white exposed borders) and as an unmistakable regional tileset / surface accent alongside `ref-03` cobalt storm skies.

## `ref-34.jpg` — Animated Style Element (Gossamer Moiré Silk-Line Ribbons)
- **Visual:** Flowing, folding 3D ribbons formed by dense parallel hairline curves creating translucent monochrome moiré silk / Lissajous smoke volumes.
- **Game Translation:** Use animated TSL curl-flowing parallel-line moiré ribbon meshes for ambient floating spatial anomalies, portal vortices, dodge-dash trails, and heavy weapon swing arcs (luminous gossamer white in dark tilesets, dark charcoal ink in White Void / Schematic tilesets).

## `ref-35.jpg` — Pattern Reference (Concentric Grainy Chromatic Arc-Rings)
- **Visual:** Concentric counter-rotating circular arc segments separated by pitch-black gaps, filled with heavy analog static grain in silver-white, muted crimson, ochre, emerald, violet, and cyan.
- **Game Translation:** Use live TSL counter-rotating grainy arc-ring shaders on sector exit portals, hub transit gates, boss arena floor circles, and animated background discs.

## `ref-36.jpg` — Mood Reference (Copper-Rust Ferrofluid / Anisotropic Flow Field)
- **Visual:** Dense rhythmic waves of directional hair/filament strokes in oxidized copper-rust, bronze, silver-white highlights, and deep velvety black troughs.
- **Game Translation:** Use animated anisotropic copper-rust / ferrofluid flow-field wave shaders for `foundry` / `amber` industrial slurry channels, chasm floor waves, and metallic directional sheen.

## `ref-37.jpg` — Menu, Shop & Inventory Atmosphere (Brutalist Monochrome Ink + Waveform Glyph)
- **Visual:** Dramatic diagonal monochrome charcoal-and-silver dry-brush/crosshatched architectural shadows over `#000`, centered by a single razor-thin white geometric waveform glyph (sine → square → triangle).
- **Game Translation:** Combine `ref-37` with `ref-10`, `ref-11`, and `ref-30` for all Menu, Shop, Inventory, Pause, and Crafting screens: deep `#000` diagonal crosshatched/halftone monochrome backdrops, 1px hairline grids, crisp minimalist white SVG waveform/oscillator glyphs as section marks, `Inter` + `IBM Plex Mono` typography, and sharp solid-color redaction-block highlight pills (`ref-30`).

## `ref-38.jpg` — "Polarized Prism / Ruby-Turquoise Crystal" Tileset & Shader Material
- **Visual:** Polarized-microscopy translucent ruby-crimson crystalline plates & glossy blistered glass over pitch black, sliced cleanly by an incandescent electric-turquoise and fiery-amber chevron prism.
- **Game Translation:** Dedicated **"Polarized Prism" regional tileset** (and Lens Gem / exotic weapon crystal material): glossy deep ruby-black faceted hex surfaces with electric turquoise + molten orange-gold prismatic edge refraction and chevron light beams.

## `ref-39.jpg` & `ref-40.jpg` — Undercity Steel Megacity & Frost Gold-Veined Monolith
- **`ref-39.jpg` (Gunmetal Steel Micro-Tower Sea):** Dense tilt-shift sea of dark blue-steel specular micro-towers sparkling with pinpoint white & warm-gold lights around twin chamfered brutalist megablocks. Direct blueprint for our undercity chasm pier density & specular steel finish.
- **`ref-40.jpg` (Frosted Stone & Molten Gold Circuit Veins):** High-key snow-frosted pale grey stone ruins surrounded by white frost crystalline spires, cracked open with glowing warm molten-gold circuit seams. Enriches `white_void` / `frost_monolith` high-key biomes.

## `ref-41.jpg` — Enemy Reference (Ultraviolet Kinetic Performer / Gallery Dancer)
- **Visual:** Agile contemporary stage performer in stark white rehearsal wear, bathed in saturated ultraviolet/electric-violet light with projected hexagonal/polygonal UV glyphs washing over body and backdrop.
- **Game Translation:** Signature agile enemy treatment for Sector III (`bloom_gallery` / `triptych_monolith`) — stark white-garbed kinetic figures bathed in ultraviolet projection light with sweeping theatrical attack poses.

## Shader Reference Note (`https://www.shadertoy.com/view/NcffRB`)
- Owner shared as a visual shader mood/motion inspiration (adapted to Collex's Master Palette System with re-tinted/skewed regional colors, implemented cleanly from scratch in Three.js TSL).

## Zone Entry Fly-By Transition (`https://www.shadertoy.com/view/ffByzK` Inspiration)
- Entering any Zone triggers a short cinematic camera fly-by swoop descending through the Zone's active regional tileset architecture (stepped hex vaults, chasm clouds, landmark walls, and Sector/Zone Swiss telemetry chyron) before smoothly locking onto K-04.

## Shader Reference Note (`https://www.shadertoy.com/view/scSyzz`)
- Owner shared as a regional tileset shader mood/pattern inspiration (implemented cleanly from scratch in Three.js TSL, color-graded to the matching tileset's sub-palette).

## Shader Reference Note (`https://www.shadertoy.com/view/sc2yDK`)
- Owner shared as a regional tileset shader pattern/color-grade inspiration (implemented cleanly from scratch in Three.js TSL, color-matched to the regional tileset palette).

## Additional Shader References
- Regional tileset shader inspirations: `fcsfW7`, `ffXBzB`, `7clyWX` (implemented from scratch in Three.js TSL, precisely color-graded to their matching regional tileset).
- Teleport vortex basis: `ttKGDt` — swirling concentric portal tunnel/vortex shader + bespoke multi-layered spatial teleport sound effect (no music; resonant sub-drop + filtered shimmer + stereo delay tail).
- Warp animation inspiration: `https://www.shadertoy.com/view/XsXXDn` (original TSL volumetric warp/bloom transition re-graded to the active Zone's regional palette).
- Minor procedural shader elements archive: `https://cc0shaders.com/` (CC0 — always adapted to TSL and color-matched to the active regional tileset palette).
- Lightweight procedural shader reference library: `https://github.com/The-Library-Of-Shaders/the-library-of-shaders.github.io` (cheap, subtle, selective effects only; all shaders scale down/off across the 5 Detail Levels, defaulting to Ultra High).

## `ref-42.jpg` – `ref-47.jpg` — Expanded Quirky/Surreal Enemy Archetypes (Color-Graded per Tileset)
- **`ref-42.jpg` (Wire-Scribble Phantom):** Humanoid formed from tangled luminous cyan/white wire-scribble loops over `#000`.
- **`ref-43.jpg` (Floating Chrome Mylar Tripods):** Glossy reflective metallic balloon-domes with dangling articulated metal ribbon-legs drifting in industrial halls.
- **`ref-44.jpg` (Glass-Canopy Cortex Walker):** Heavy bipedal industrial walker housing a pulsing organic brain under a clear dome (solo Large Heavy).
- **`ref-45.jpg` (Scrap CRT-Goggle Automaton):** Eerie junk-assembled skull construct with giant lens goggles, CRT monitor shoulders, wire-cage head, and hanging fabric strips (solo Heavy / Rare Elite).
- **`ref-46.jpg` (Projected Shadow-Double Walkers):** Crisp dark silhouettes striding across stark black-and-white geometric projection grids.
- **`ref-47.jpg` (Surreal Winged-Eye Swarms):** Uncanny floating winged single-eye apparitions (perfect for Swarm [10–30] packs in Gallery/White/Prism Zones, re-graded to the active Zone's palette).

## `ref-48.jpg` – `ref-54.jpg` — Hero (Unit K-04) Couture-Sci-Fi Silhouette & Industrial Weapons
- **Core Silhouette:** Lean, realistic 7.5-head athletic proportions (eliminating chunky cartoon proportions completely).
- **Helmet (`ref-48`, `ref-54`):** Gloss-white/brushed-steel spherical helmet with deep reflective pitch-black bubble visor and swept-back Sputnik wire antennae.
- **Suit & Coat (`ref-48`, `ref-51`, `ref-52`, `ref-53`, `ref-54`):** Matte-black sculpted carapace torso with subtle titanium/bronze seams, single asymmetric **arterial-crimson shoulder pauldron**, long split charcoal coat-tails with **crimson inner lining**, contrasting sleek white/silver lower legs, and dark articulated boots.
- **Industrial Weapons (`ref-49`):** Zero medieval shapes — heavy **acoustic sonic pole-cannon** with speaker cone, mixer faders, ochre/gunmetal housing, and cyan arc emitters; twin-chamber pneumatic cannon; optical telephoto rail-rifle; high-voltage arc-baton; rigged stage floodlight.

## `ref-55.jpg` – `ref-60.jpg` — The 6 Boss Archetypes
1. **`ref-55.jpg` (Ochre/Gold Biomechanical Sovereign):** Chitinous gold/obsidian cybernetic titan with glowing amber dorsal filaments & swept blades (Sector II).
2. **`ref-56.jpg` (Cobalt Mechanical Leviathan):** Colossal blue-lit ribbed serpent-machinery & circular astrolabe gears (Sector I / Observatory).
3. **`ref-57.jpg` (Chrome Swept-Fin Dreadnought):** Gleaming brushed-chrome automaton with towering vertical stabilizer fins & crimson/amber exhaust arcs (Sector III / Prism).
4. **`ref-58.jpg` (High-Voltage Ink Colossus):** Pitch-black graphic silhouette discharging jagged magenta & acid-green lightning bolts (Sector III / Bloom).
5. **`ref-59.jpg` (Four-Armed Masked Wraith):** Tall gaunt multi-armed figure with white angular mask, single red optic, tattered rose-crimson mantle & hanging gold chains (Sector IV / White Void).
6. **`ref-60.jpg` (Pale Monochrome Sovereign):** Shaved-head pale cybernetic titan with matte-black jawplate, bronze cranial crest, and horizontal glowing slit optics (Sector V Finale).

## `ref-61.jpg` – `ref-65.jpg` — Zone Quality Benchmarks & End Boss
- **`ref-61.jpg`:** Flowing luminous white/champagne-gold translucent ribbon sweeps + dark reflective sphere + cyan optical flare.
- **`ref-62.jpg`:** Mirror-black architectural hall with rotating gyroscopic magenta/violet armillary ring centerpiece & warm amber recessed floor light bays.
- **`ref-63.jpg`:** Deep teal concentric wireframe telemetry tunnel with crisp radial CAD ticks and optical depth bokeh.
- **`ref-64.jpg`:** Obsidian silhouette laced with molten ember cracks dissolving into drifting dark ash particles against smoky storm skies.
- **`ref-65.jpg` (End Boss Reference):** Towering jagged dark-chrome biomechanical colossus with glowing pinpoint crimson eyes, backlit by cold cyan anamorphic flares and rising embers.

## `ref-66.jpg` — End Boss Interaction & Telegraph Choreography (Not Visual Style)
- **Combat Choreography:** Sweeping multi-ribbon wide cleave arcs, concentric geometric halo charge rings around the boss's head/core, piercing high-velocity beam/lance projectiles, and branching ground lightning fissures radiating from heavy impacts.

## `ref-67.jpg` – `ref-70.png` — Additional Matched Enemy Archetypes
- **`ref-67.jpg` (Tesla-Coil Cyber-Zealot):** Dorsal high-voltage yellow-banded capacitor coils arcing electric blue-white lightning (`corroded_noir`, `cyanotype_vault`).
- **`ref-68.jpg` (Four-Armed Neon-Piped Enforcer):** Multi-armed street enforcer in glowing seam-piped trench coat (`subdeck_media`, `ferrofluid_forge`).
- **`ref-69.jpg` (Hex-Dome Heavy Exo-Trooper):** Heavy industrial armor with a hexagonal-paneled dorsal reactor dome and glowing warm-gold energy blade (`sodium_lightbox`, `frost_monolith`).
- **`ref-70.png` (Glass-Cylinder Head-Tank Trooper):** Industrial soldier wearing an oversized transparent glass specimen cylinder helmet with mounted shoulder work-lamp & exhaust pipes (`white_void`, `schematic_vellum`, `subdeck_media`).

## `ref-71.jpg` — Final End Game Scene
- **Visual:** Monumental brutalist concrete hall pierced by towering split monoliths with concentric glowing crimson-rimmed circular cutouts opening out onto real daylight sky, calm water, green horizon, and birds — casting dramatic concentric sunlight bands across a geometric stone-and-water-channel floor.

## `ref-72.jpg` – `ref-76.jpg` — Extended Biome-Matched Enemy Archetypes
- **`ref-72.jpg` (Glass-Domed Cyber-Skull Husk):** Translucent oval glass visor enclosing a wired skull with a glowing mechanical monocle optic and trailing umbilical neck hoses (`corroded_noir`, `observatory`, `splintered_web`).
- **`ref-73.jpg` (Asymmetric Chitin-Visor Stalker):** Half-plated matte-black bio-mechanical cranial visor & curved mantis arm-blade with electric cyan accent hair/energy (`bloom_gallery`, `prism_refraction`, `cyanotype_vault`).
- **`ref-74.jpg` (Porcelain-Plated Android):** Sleek, clinical gloss-white ceramic cybernetic plates over a pale humanoid profile (`white_void`, `schematic_vellum`, `alabaster_lattice`).
- **`ref-75.jpg` (Crimson-Thread Void Mannequin):** Pale synthetic mannequin suspended in pitch-black void, entwined with floating crimson organic coral-thread wisps, hovering pearl spheres, and dark botanical fronds (`splintered_web`, `synaptic_cortex`, `wet_room_finale`).
- **`ref-76.jpg` (Bio-Plated Spiked Berserker):** Heavy teal-and-violet mottled bio-armor with spiked iron maul, hanging canisters, and glowing amber eyes (`ferrofluid_forge`, `sodium_lightbox`, `rust_monolith`).

## `ref-77.jpg` — Solid Opaque Playable Terrain & Pure Black Void Borders
- **Visual:** 100% solid opaque, richly textured ground plane framed by sculpted wall rims that drop cleanly into pure matte black void (`#000000`) in all unwalkable areas between rooms/passages — zero translucent floors or distracting undercity beneath, maximizing top-down ARPG readability.

## `ref-78.jpg` & `ref-79.jpg` — Merged Sci-Fi Telemetry Broadcast + Chamfered Luminous UI Design System
- **`ref-78.jpg`:** Pure `#000000` telemetry matrix with micro-dot grid, bold arterial-crimson bracketed header pills (`[ HEADER ]`), circular radial tick-ring gauges around the radar, and segmented white/crimson equalizer micro-bars.
- **`ref-79.jpg`:** Chamfered stepped sci-fi modal frames (`clip-path` bevels), notched left-edge vent slots, dotted telemetry background, and a crisp luminous dual-tone rim gradient (arterial crimson `#ff2442` → electric ice-cyan `#18e0d0`).

## `ref-80.jpg` – `ref-86.jpg` — Machine bodies, broken signal, white hall (owner, 30 December 2026)
Moods and principles only. No figure, mark or lettering in these pictures is copied into the game.
- **`ref-80.jpg` (Black Gloss Figure):** Closed black shell without a face, thin panel gaps, a few small cyan rings as the only light, soft out-of-focus lamps behind. Large calm shapes, detail gathered at the neck, wrist and shoulder.
- **`ref-81.jpg` (Assembly Bay):** Pale worn shells hung in a dark workshop, hoses and cable bundles growing out of spine and joints, corrugated tubes, stencilled numbers, a line-drawn projection as the lamp of the scene. Cold cyan light on warm dirty walls, one red object.
- **`ref-82.jpg` (Burnt Face):** Black face plate broken open, glowing cracks at the edge of the break, one small hot lens, smoking muzzles on the shoulders, ash in the air, grey haze behind.
- **`ref-83.jpg` (Torn Signal):** A figure on pure black, cut into horizontal slices that have jumped sideways, red and cyan apart, scan lines. For screens, apparitions, entrances and deaths, always short, never as a resting effect over the whole picture.
- **`ref-84.jpg` (White Hall):** For the white tilesets. One huge black gloss body in a pale hall, one red point of light, a white disc of light in the floor, thin black lines around the walls, tiny people for scale. White is lit fog and enamel, black is a mirror.
- **`ref-85.jpg` (Porcelain and Works):** White glossy shells with exact ports and pins, a clear belly window over dense works, bare metal in the gaps.
- **`ref-86.jpg` (Plated Neck):** The nearest to the wanted enemy. Blank pale skull dome with a crack and stains, sunk forward on a neck of overlapping ochre plates, plates with bitten edges like bone, ribs of plate on the flank, dark cold cloth and webbing between them, ink contour of uneven weight, two or three flat steps of value, small stencils, spatter.

## `ref-87.jpg` – `ref-100.jpg` — The Broken Signal (owner, 30 December 2026: "I want this look")
Moods and principles only. No face, body, sign or lettering in these pictures is copied into the game.
- **`ref-87.jpg` (Dithered Portrait):** One-bit dither, rows torn out to the right, noise that turns to colour only where the data is most damaged.
- **`ref-88.jpg` (Burnt Horizon):** Vertical rain of fine lines, black stepped blocks lying across a hot light, a hairline grid over all of it.
- **`ref-89.jpg` (Lost Channel):** Picture on the left third, the rest falls to black; screen weave, moiré, rows of small bright dropouts.
- **`ref-90.jpg` (Quiet Tracking):** Nearly black. Pale blocks in rows, a jittering trace, scan lines. The resting state of the look.
- **`ref-91.jpg` (Melted Slices):** Upright slices of a head slide against each other in waves; colour parts only at the seams; heavy layered black below.
- **`ref-92.jpg` (Torn Outline):** Only the outline is left, cut into bands that jumped sideways, two colours apart, on pure black.
- **`ref-93.jpg` (Row Smear):** Bright rows drag out sideways from the edge of a head like light trails; the middle stays sharp.
- **`ref-94.jpg` (Torn Neon Sign):** One simple glowing shape, small blocks displaced along its edge.
- **`ref-95.jpg` (Overgrown Figure):** Black and white, strong light from behind, a surface of threads and knots.
- **`ref-96.jpg` (Shifted Panels):** Large calm rectangles of the picture moved by a hand's width, brushed smear between them.
- **`ref-97.jpg` (Striped Symmetry):** Hard black and white stripes wrap a mirrored form; small green instrument marks; near-black room.
- **`ref-98.jpg` (Four Ways to Come Apart):** Torn paper, dots along contour lines, smoke, double exposure in cold and warm light.
- **`ref-99.jpg` (Overloaded Altar):** Symmetry, code rain and discharge. Too full and too literal as a whole: take only the mirrored order and the framed screens.
- **`ref-100.jpg` (Edge of the Data):** A dark surface frays at one side into short horizontal streaks of light. The model for the rim of the walkable ground.

## `ref-101.jpg` – `ref-106.jpg` — The Six Dreamt Looks (owner, 30 December 2026: "these are the looks I am dreaming of")
The strongest statement of the wanted look. Own Blender studies: `assets-src/looks/`.
- **`ref-101.jpg` (Helmet in the Tube):** Closed helmet in profile, glass edge lit blue, cyan and white, pale dead head inside, dot weave of an old screen, rows of bright drops, magenta torn off to the back.
- **`ref-102.jpg` (Hall of Data):** Walls of falling light threads, ceiling of dots, doors within doors holding a sunset, mirror floor with black tiles and torn rows, one tiny visitor for scale.
- **`ref-103.jpg` (Panel Sphere):** Black plates around a hot red core, short cyan edges, discharge into a white slab of light, whole slices shifted, blurred twins far away.
- **`ref-104.jpg` (Contour Bust):** One red on black. A head made only of parallel cuts, a missing band, loose points on the weak side, one lone trace.
- **`ref-105.jpg` (Sleeping Face):** Warm light from one side, cold from the other, rows dragged into dotted segments, edges lost in black. For screens and walls only, always newly made and always damaged.
- **`ref-106.jpg` (Mirrored Mass):** Lavender white and black, exact symmetry, stepped blocks hanging into a large black void, moiré, streaks running outwards. The model for the white Zones.

## `ref-107.jpg` – `ref-119.jpg` — Painted Light, Ink Line, Bone and Metal (owner, 30 December 2026: "so you never run out")
Moods and principles only. No vehicle, figure, creature, building or lettering in these pictures is copied into the game.
- **`ref-107.jpg` (Wet Street at Night):** Nearly all black; one large orange lamp, one green haze, one thin violet tube. Wet ground repeats the three colours. The nearest to the wanted alley.
- **`ref-108.jpg` (Pale Vault):** Huge pale blue shell with fine engraved pattern, one low white sun, dark gloss body in front. Detail for the white Zones: pattern so fine that it reads as air.
- **`ref-109.jpg` (Hot Ground, Cold Sky):** Ground glows red to orange, bodies above are cold blue gloss and carry the glow along their underside.
- **`ref-110.jpg` (Lit Cabin):** Blue dusk, one warm interior as the only bright place, black spiked plants cut across the front.
- **`ref-111.jpg` (Rain and Steam):** Heavy body in teal rain, lit from behind, steam columns that catch red at the root, a row of flat white lamps.
- **`ref-112.jpg` (Drawn Light):** Pure black, only thin coloured lines; body light sits in the rim and in small lamps at the tips.
- **`ref-113.jpg` (Rays over the Sea):** Two-colour ray fan behind one dense silhouette, large empty plane below with one tiny boat.
- **`ref-114.jpg` (Plated Head):** Lead picture for enemies and figures. Head from clean interlocking plates, one uneven ink contour, hatching only in the hollows, thin yellow seams, open works behind the ear and jaw, three flat values.
- **`ref-115.jpg` (Hatched Stone and Hull):** Black and white; stone and metal told apart only by the direction and density of the hatching.
- **`ref-116.jpg` (Tower on Red):** One grey mass before a flat red to orange sky; dents, holes, horn-like growths, broken rim.
- **`ref-117.jpg` (Red Hull):** Very large rounded body split into hundreds of drawn plates, red to white fade at the base, lit openings, tiny crowd.
- **`ref-118.jpg` (Out of the Panel):** Night blue, one lit panel, the picture on it leaves the frame as torn light. The model for apparitions that step out of screens.
- **`ref-119.jpg` (Ribbed Case):** Polished steel over black, dense ribs around a frame, knuckle-like joints, pipes tucked under the rim, broken inlay behind glass. The model for gates, chests, weapons and joints of enemies.

## `ref-120.jpg` – `ref-126.jpg` — Machine Characters (owner, 30 December 2026)
Lead pictures for new enemies and figures. No figure, face, logo or lettering in them is copied into the game.
- **`ref-120.jpg` (Walker in the Alley):** Tall worn body, small red lamps along chest, elbows and knees, cloth over open cable, wet blue street. For the dark neon Zones.
- **`ref-121.jpg` (Hanging Machine):** Seen from below: one hot vertical slit in a black core, jointed arms spread like a spider, blue haze behind.
- **`ref-122.jpg` (Counter at Night):** Thin upright machine beside a broad dressed person, blue and green room. For the Outposts.
- **`ref-123.jpg` (Porcelain Profile):** First choice for the white Zones: white shells with dark seams, one large cyan lens, magenta only in the open works, clean ink lines on empty white.
- **`ref-124.jpg` (Skull Without Signal):** Scan lines, sliced rows, parted colours at the edges only. For screens and deaths.
- **`ref-125.jpg` (Blade Shoulders):** Black body, narrow facets catch blue and violet, tall pointed shoulders. The silhouette for heavy enemies.
- **`ref-126.jpg` (Worn Skull Face):** Chipped pale plates over dense cable at neck and waist, dark sockets, one lamp in the eye. The measure for detail at face, neck and joints.

## `ref-127.jpg` – `ref-136.jpg` — Black Architecture and Data Halls (owner, 30 December 2026)
For Zones, walls, the rim of the map and light walls. Buildings, craft and signs are not copied.
- **`ref-127.jpg` (Black and White Tunnel):** Strict symmetry, walls of dark tiles in unequal grey, few white tubes that all run to one point.
- **`ref-128.jpg` (Red Moon City):** Three flat colours: green haze, black masses, red light in thin vertical strips. Tiny people.
- **`ref-129.jpg` (Night Shaft):** Black ragged masses at both sides, cold blue depth between them, hanging cables, one round lamp.
- **`ref-130.jpg` (Olive Storm):** Two slabs in dirty olive light, scaffolds as a black frame, very few small warm lamps.
- **`ref-131.jpg` (Black Hall):** Huge smooth slabs, one hanging block, a thin white line where wall meets floor, stains and dull reflections. The nearest to how a Zone in this game can look.
- **`ref-132.jpg` (Overgrown Walls):** Walls grown from thousands of broken vertical parts, torn tops, one crack of light. For walls and the rim of the map.
- **`ref-133.jpg` (White Tubes):** Tubes in pairs at strict distances, rough walls that catch them, bright ground. For gates and white Zones.
- **`ref-134.jpg` (Dotted Veil):** Dots on crossing curves, very dark. For traces in the air and light walls. Never as waves over the ground.
- **`ref-135.jpg` (Mirrored Core):** A symmetric machine of dense circuit lines, light only in the grooves. Take the grooves, not the full rainbow.
- **`ref-136.jpg` (Stacked Tenement):** Hundreds of patched boxes, cranes and cables in grey green haze, one single pink sign. For the tenement Zones.

## `ref-137.jpg` – `ref-150.jpg` — Painted Ruins, Dark Glass and Exact Dots (owner, 30 December 2026)
With the note "palette needs correction": measured, 11 of the 14 keep to black or grey plus at most two neighbouring hues or one cold and one warm light. Cities, bodies and signs are not copied.
- **`ref-137.jpg` (Yellow Ruin):** Black hanging masses before one hot yellow backlight, red haze on the ground, a tiny figure. Two hues, both from the light, none in the masses.
- **`ref-138.jpg` (Light Rush):** Streaks and square sparks that all run to one white point. For travel, dash and the strongest skill, short and rare.
- **`ref-139.jpg` (Line Ribbon):** Hair-thin lines on two crossing curves, almost black. For traces in the air and light walls. Never as waves over the ground.
- **`ref-140.jpg` (Teal Ruin):** Wet black towers between teal ground haze and pale rose sky. A cold and a warm hue that never mix on one surface.
- **`ref-141.jpg` (Black Liquid Glass):** Smooth black bodies seen only by violet and magenta edge light. For ferrofluid, resin and dark glass.
- **`ref-142.jpg` (Black Stair):** Two black slabs, a lit stair between them, fine drawn lines on top. Pure grey. For gates and boss approaches.
- **`ref-143.jpg` (Teal Needle City):** A dense city of upright strokes, teal in every depth, cream only in the traffic. For the rim of the map and light walls.
- **`ref-144.jpg` (Split Spectrum Body):** A body that exists only as colour-split edges in the dark. For the apparition and short tears; colours from the Zone palette.
- **`ref-145.jpg` (Glass Machine):** Rows of glass blades over blue steel, thin film colour only in the highlights. For the optic Zones and their enemies.
- **`ref-146.jpg` (Dotted Sphere, Colour):** A folded sphere of dots. Take the exact dots and the folds, not the full rainbow.
- **`ref-147.jpg` (Ribbed Idol):** A symmetric dark machine of hundreds of ribs under one cold arc of light, few amber points. For bosses and landmarks.
- **`ref-148.jpg` (Hanging Megastructure):** Stacked concrete decks over nothing, cables in long parallel lines, warm grey against cool grey. For towers beyond the walls.
- **`ref-149.jpg` (Dotted Sphere, Grey):** The same folds without any colour. The version for light walls and scans.
- **`ref-150.jpg` (City Shaft):** Thousands of blocks around one round pale opening, black green depth. For gates, travel and loading pictures.
