/**
 * Exhaustive Loaded-Library Architecture Registry.
 *
 * Single source of truth for the debug view's LIBRARY LAB tab and architecture documentation:
 * lists every runtime library, its pinned version, layer, role, wiring and relationships.
 *
 * `markUsed(pkg)` is a session call counter: each adapter calls it from its main entry points, so
 * the debug view shows real calls this session instead of a hard-coded "LIVE" label. The counter
 * is a plain Map, has no effect on game state and is never read by the simulation.
 */

export { markUsed, usageCount } from '../shared/usage';

/**
 * How a library is wired today, checked against the call sites (19 Dec 2026):
 * - `game`: the running game calls the adapter;
 * - `partial`: the game calls part of it, some advertised parts have no caller (see `note`);
 * - `adapter-only`: an adapter exists, no game code calls it yet;
 * - `core`: used everywhere at boot, not instrumented per call.
 */
export type LibraryWiring = 'game' | 'partial' | 'adapter-only' | 'core';

export type LibraryLayer =
  | 'Simulation & ECS'
  | 'AI, Steering & Rules'
  | 'Procedural Generation'
  | 'WebGPU Renderer & VFX'
  | 'Physics & Navigation'
  | 'UI, Data Viz & Motion'
  | 'Audio & Narrative'
  | 'State, Bus & Persistence';

export interface LibraryEntry {
  readonly pkg: string;
  readonly version: string;
  /** A shared profiler row may cover several independently pinned modules. */
  readonly packages?: Readonly<Record<string, string>>;
  readonly layer: LibraryLayer;
  readonly role: string;
  readonly module: string;
  readonly feedsInto: readonly string[];
  readonly readsFrom: readonly string[];
  readonly wiring: LibraryWiring;
  /** What is and is not wired, where the role text would claim more. */
  readonly note?: string;
}

export const LOADED_LIBRARIES: readonly LibraryEntry[] = [
  // Simulation & ECS
  {
    pkg: 'koota',
    version: '0.6.6',
    layer: 'Simulation & ECS',
    role: 'Deterministic Entity-Component-System world holding all traits (Player, Enemy, Item, Run, Level)',
    module: 'src/sim/world/traits.ts, src/sim/world/sim.ts',
    readsFrom: ['pure-rand', 'zod', '@yantra-core/sutra', 'yuka'],
    feedsInto: ['three', 'zustand', 'nanoevents'],
    wiring: 'core',
  },
  {
    pkg: 'zod',
    version: '4.6.7',
    layer: 'Simulation & ECS',
    role: 'Runtime schema validation for Level grids, save payloads, and item/economy definitions',
    module: 'src/sim/level/schema.ts, src/sim/save.ts, src/game/storage/index.ts',
    readsFrom: [],
    feedsInto: ['koota', 'idb-keyval'],
    wiring: 'core',
    note: 'Schemas in src/sim/level/schema.ts, src/sim/save.ts and src/game/storage/index.ts.',
  },
  // AI, Steering & Rules
  {
    pkg: '@yantra-core/sutra',
    version: '1.8.0',
    layer: 'AI, Steering & Rules',
    role: 'Declarative behavior-tree rule engine evaluating enemy/boss/encounter tactical intents',
    module: 'src/sim/ai/sutraRules.ts',
    readsFrom: ['koota'],
    feedsInto: ['yuka', 'koota'],
    wiring: 'game',
    note: 'evaluateTacticalIntent runs from src/sim/systems/tactics.ts.',
  },
  {
    pkg: 'yuka',
    version: '0.7.8',
    layer: 'AI, Steering & Rules',
    role: 'Headless steering (seek, arrive, flee, separation) for live enemy movement',
    module: 'src/sim/ai/yukaAgent.ts',
    readsFrom: ['@yantra-core/sutra', 'koota'],
    feedsInto: ['koota'],
    wiring: 'game',
    note: 'YukaSteering drives live enemy movement (src/sim/systems/tactics.ts) alongside hub NPC steering (src/sim/npc/hubNpcs.ts).',
  },
  // Procedural Generation
  {
    pkg: 'pure-rand',
    version: '8.4.2',
    layer: 'Procedural Generation',
    role: 'Deterministic seedable PRNG (xoroshiro128+) for reproducible levels, packs, and loot rolls',
    module: 'src/sim/core/rng.ts',
    readsFrom: [],
    feedsInto: ['simplex-noise', 'koota'],
    wiring: 'core',
  },
  {
    pkg: 'simplex-noise',
    version: '4.0.3',
    layer: 'Procedural Generation',
    role: '3-octave fBm elevation & moisture fields for organic biome drainage banding (FLOODED -> GRATE -> SLAB)',
    module: 'src/sim/level/generate.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
    wiring: 'game',
    note: 'createNoise2D in src/sim/level/generate.ts (not instrumented: generator file owned by the sim work).',
  },
  {
    pkg: '@homie-rocks/scatter',
    version: '0.1.0',
    layer: 'Procedural Generation',
    role: 'Route clearance, keep-out masks and prop spacing',
    module: 'src/sim/level/scatterAdapter.ts',
    note: 'Placement runs during level generation. The simulation does not report per-call counts for this adapter.',
    readsFrom: [],
    feedsInto: ['koota'],
    wiring: 'game',
  },
  {
    pkg: 'rot-js',
    version: '2.2.1',
    layer: 'Procedural Generation',
    role: 'Hex (six-neighbour) cellular cave interiors, plus hex field of view and A* path helpers (BSD-3-Clause)',
    module: 'src/sim/level/rotAdapter.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
    wiring: 'game',
    note: 'generateRotCaveMask is the default cave engine (LABYRINTH.engine) via src/sim/level/labyrinth.ts; hexFov drives minimap fog of war (src/game/hud/minimap/staticLayer.ts); hexPath is provided per labyrinth-interiors spec.',
  },
  // WebGPU Renderer & VFX
  {
    pkg: 'three',
    version: '0.188.0',
    layer: 'WebGPU Renderer & VFX',
    role: 'WebGPURenderer + TSL node materials + PCF dynamic shadows + WebGL 2 fallback (?forceWebGL=1)',
    module: 'src/engine/renderer.ts, src/engine/look.ts, src/game/view/**',
    readsFrom: ['koota', 'three-mesh-bvh', 'three.quarks', 'gsap'],
    feedsInto: ['stats-gl'],
    wiring: 'core',
  },
  {
    pkg: 'three.quarks',
    version: '0.18.0',
    layer: 'WebGPU Renderer & VFX',
    role: 'WebGPU-native batched GPU particle engine (three.quarks/webgpu) for combat sparks & impacts',
    module: 'src/game/view/fx/quarks.ts',
    readsFrom: ['nanoevents', 'koota'],
    feedsInto: ['three'],
    wiring: 'game',
  },
  {
    pkg: 'tsl-textures',
    version: '3.0.6',
    layer: 'WebGPU Renderer & VFX',
    role: 'Tree-shaken procedural TSL surface-wear & concrete/grime node textures (WebGPU + WebGL 2 parity)',
    module: 'src/engine/materials/tslTextures.ts',
    readsFrom: ['three'],
    feedsInto: ['three'],
    wiring: 'game',
  },
  {
    pkg: 'camera-controls',
    version: '3.1.2',
    layer: 'WebGPU Renderer & VFX',
    role: 'Damped top-down orbiting, bounded zoom & named view transitions (bypassed in ?test=1)',
    module: 'src/engine/cameraRig.ts',
    readsFrom: ['three'],
    feedsInto: ['three'],
    wiring: 'game',
  },
  {
    pkg: 'stats-gl',
    version: '4.2.3',
    layer: 'WebGPU Renderer & VFX',
    role: 'Live GPU/CPU frame-time & draw-call telemetry overlay toggled from Debug Console',
    module: 'src/engine/statsOverlay.ts',
    readsFrom: ['three'],
    feedsInto: [],
    wiring: 'game',
    note: 'Created at boot outside test mode; shown with TOGGLE STATS-GL.',
  },
  // Physics & Navigation
  {
    pkg: 'three-mesh-bvh',
    version: '0.10.1',
    layer: 'Physics & Navigation',
    role: 'Accelerated BVH spatial raycasting & mesh collision bounds built once per static floor/wall',
    module: 'src/engine/physics/bvh.ts',
    readsFrom: ['three'],
    feedsInto: ['three'],
    wiring: 'game',
  },
  {
    pkg: 'flatbush',
    version: '4.10.0',
    layer: 'Physics & Navigation',
    role: 'Deterministic ArrayBuffer-backed 2D packed Hilbert R-tree spatial index for fast placement & pack queries',
    module: 'src/sim/spatial/flatbushIndex.ts',
    readsFrom: [],
    feedsInto: ['koota'],
    wiring: 'game',
  },
  // UI, Data Viz & Motion
  {
    pkg: 'd3',
    version: '3.x / 4.x',
    packages: {
      'd3-force': '3.0.1',
      'd3-interpolate': '3.0.2',
      'd3-scale': '4.0.3',
      'd3-selection': '3.0.1',
      'd3-shape': '3.2.1',
      'd3-zoom': '3.0.1',
    },
    layer: 'UI, Data Viz & Motion',
    role: 'Gear radar and comparison charts, Ink graph layout and zoom',
    module: 'src/game/hud/character/d3Adapter.ts, src/game/hud/debug/d3Graph.ts',
    readsFrom: ['zustand'],
    feedsInto: [],
    wiring: 'game',
  },
  {
    pkg: 'gsap',
    version: '3.15.1',
    layer: 'UI, Data Viz & Motion',
    role: 'Unified UI kinetic typography, panel/counter micro-transitions, and 3D Object3D hit-squash/spawn-pop tweens',
    module: 'src/engine/gsapUi.ts, src/engine/motion.ts, src/engine/gsapThree.ts',
    readsFrom: ['zustand', 'nanoevents'],
    feedsInto: ['three'],
    wiring: 'game',
    note: 'Single consolidated animation engine for HUD panels, counters, banners, and Three.js actor pulses.',
  },
  {
    pkg: '@fontsource-variable/bodoni-moda',
    version: '6.0.0',
    layer: 'UI, Data Viz & Motion',
    role: 'Titles and editorial marks, variable with optical size',
    module: 'src/game/hud/fonts.css',
    readsFrom: [],
    feedsInto: [],
    wiring: 'core',
  },
  {
    pkg: '@fontsource/ibm-plex-mono',
    version: '6.0.0',
    layer: 'UI, Data Viz & Motion',
    role: 'Stats, coordinates and telemetry',
    module: 'src/game/hud/fonts.css',
    readsFrom: [],
    feedsInto: [],
    wiring: 'core',
  },
  {
    pkg: '@fontsource/inter',
    version: '6.0.0',
    layer: 'UI, Data Viz & Motion',
    role: 'Headings, labels and buttons',
    module: 'src/game/hud/fonts.css',
    readsFrom: [],
    feedsInto: [],
    wiring: 'core',
  },
  {
    pkg: '@fontsource/noto-sans',
    version: '6.0.0',
    layer: 'UI, Data Viz & Motion',
    role: 'Fallback for letters the other families lack',
    module: 'src/game/hud/fonts.css',
    readsFrom: [],
    feedsInto: [],
    wiring: 'core',
  },
  // Audio & Narrative
  {
    pkg: 'tracery-grammar',
    version: '2.8.4',
    layer: 'Audio & Narrative',
    role: 'Seeded operator barks and lore',
    module: 'src/sim/lore/traceryLore.ts',
    readsFrom: [],
    feedsInto: ['koota'],
    wiring: 'game',
  },
  {
    pkg: 'inkjs',
    version: '2.4.1',
    layer: 'Audio & Narrative',
    role: 'Branching narrative runtime executing compiled public/story/collex.json (story director)',
    module: 'src/game/story/index.ts',
    readsFrom: ['koota'],
    feedsInto: ['zustand', 'nanoevents'],
    wiring: 'game',
  },
  {
    pkg: 'tone',
    version: '15.1.22',
    layer: 'Audio & Narrative',
    role: 'Procedural atmospheric drone & environmental rain/ambience synthesizer (non-music)',
    module: 'src/engine/audio/boot.ts',
    readsFrom: ['nanoevents'],
    feedsInto: [],
    wiring: 'game',
  },
  {
    pkg: 'zzfx',
    version: '1.4.0',
    layer: 'Audio & Narrative',
    role: 'Zero-latency procedural combat, UI click, hit, and loot micro-SFX generator',
    module: 'src/engine/audio/boot.ts',
    readsFrom: ['nanoevents'],
    feedsInto: [],
    wiring: 'game',
  },
  // State, Bus & Persistence
  {
    pkg: 'xstate',
    version: '5.33.5',
    layer: 'State, Bus & Persistence',
    role: 'App-level state machine governing flow transitions (title -> playing -> paused -> dead)',
    module: 'src/game/flow.ts',
    readsFrom: ['koota'],
    feedsInto: ['zustand', 'gsap'],
    wiring: 'game',
  },
  {
    pkg: 'zustand',
    version: '5.1.1',
    layer: 'State, Bus & Persistence',
    role: 'Unidirectional HUD view-model store written once per frame from ECS state',
    module: 'src/game/hud/index.ts',
    readsFrom: ['koota', 'xstate', 'inkjs'],
    feedsInto: ['d3', 'gsap'],
    wiring: 'core',
  },
  {
    pkg: 'nanoevents',
    version: '10.0.0',
    layer: 'State, Bus & Persistence',
    role: 'Zero-overhead typed in-memory event bus decoupling simulation events from VFX, audio & HUD',
    module: 'src/engine/bus.ts',
    readsFrom: ['koota'],
    feedsInto: ['three.quarks', 'gsap', 'tone', 'zzfx'],
    wiring: 'core',
  },
  {
    pkg: 'idb-keyval',
    version: '6.3.0',
    layer: 'State, Bus & Persistence',
    role: 'IndexedDB persistence for settings, run telemetry, and character save slots',
    module: 'src/game/storage/index.ts',
    readsFrom: ['zod', 'koota'],
    feedsInto: ['koota'],
    wiring: 'game',
  },
];
