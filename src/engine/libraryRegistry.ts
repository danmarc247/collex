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

export { markUsed, usageCount } from '../sim/usage';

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
    module: 'src/sim/traits.ts, src/sim/sim.ts',
    readsFrom: ['pure-rand', 'zod', '@yantra-core/sutra', 'yuka', 'kompute'],
    feedsInto: ['three', 'zustand', 'nanoevents'],
    wiring: 'core',
  },
  {
    pkg: 'zod',
    version: '4.6.7',
    layer: 'Simulation & ECS',
    role: 'Runtime schema validation for Level grids, save payloads, and item/economy definitions',
    module: 'src/sim/level/schema.ts, src/sim/save.ts, src/game/storage.ts',
    readsFrom: [],
    feedsInto: ['koota', 'idb-keyval'],
    wiring: 'core',
    note: 'Schemas in src/sim/level/schema.ts, src/sim/save.ts and src/game/storage.ts.',
  },
  // AI, Steering & Rules
  {
    pkg: '@yantra-core/sutra',
    version: '1.8.0',
    layer: 'AI, Steering & Rules',
    role: 'Declarative behavior-tree rule engine evaluating enemy/boss/encounter tactical intents',
    module: 'src/sim/ai/sutraRules.ts',
    readsFrom: ['koota'],
    feedsInto: ['yuka', 'kompute', 'koota'],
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
    wiring: 'partial',
    note: 'YukaSteering drives live enemy movement (systems/tactics.ts); YukaEncounterCoordinator has no caller.',
  },
  {
    pkg: 'kompute',
    version: '1.13.0',
    layer: 'AI, Steering & Rules',
    role: 'Pure-JS steering solver (arrive, seek, separation); adapter kept, not wired into the game',
    module: 'src/sim/ai/komputeSteering.ts',
    readsFrom: ['@yantra-core/sutra', 'koota'],
    feedsInto: ['koota'],
    wiring: 'adapter-only',
    note: 'computeKomputeSteer has no caller in the game; movement uses Yuka.',
  },
  // Procedural Generation
  {
    pkg: 'pure-rand',
    version: '8.4.2',
    layer: 'Procedural Generation',
    role: 'Deterministic seedable PRNG (xoroshiro128+) for reproducible levels, packs, and loot rolls',
    module: 'src/sim/rng.ts',
    readsFrom: [],
    feedsInto: ['simplex-noise', 'labyrinthos', 'koota'],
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
    pkg: 'labyrinthos',
    version: '1.1.2',
    layer: 'Procedural Generation',
    role: 'Procedural maze & dungeon topology generator adapter for macro-scale 6-12x hex zones',
    module: 'src/sim/level/labyrinthosAdapter.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
    wiring: 'game',
    note: 'generateLabyrinthMask is called by src/sim/level/labyrinth.ts for cave and maze layouts.',
  },
  {
    pkg: 'rot-js',
    version: '2.2.1',
    layer: 'Procedural Generation',
    role: 'Hex (six-neighbour) cellular cave interiors, plus hex field of view and A* path helpers (BSD-3-Clause)',
    module: 'src/sim/level/rotAdapter.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
    wiring: 'partial',
    note: 'generateRotCaveMask is the default cave engine (LABYRINTH.engine) via src/sim/level/labyrinth.ts; hexFov and hexPath have no caller in the game yet.',
  },
  // WebGPU Renderer & VFX
  {
    pkg: 'three',
    version: '0.187.0',
    layer: 'WebGPU Renderer & VFX',
    role: 'WebGPURenderer + TSL node materials + PCF dynamic shadows + WebGL 2 fallback (?forceWebGL=1)',
    module: 'src/engine/renderer.ts, src/engine/look.ts, src/game/view/**',
    readsFrom: ['koota', 'three-mesh-bvh', 'three.quarks', 'animejs'],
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
    pkg: '@pixiv/three-vrm',
    version: '3.6.1',
    layer: 'WebGPU Renderer & VFX',
    role: 'Optional VRM 1.0 avatar loader adapter (lazy-loaded only on explicit call; unused at runtime)',
    module: 'src/game/view/actors/vrmLoader.ts',
    readsFrom: [],
    feedsInto: ['three'],
    wiring: 'adapter-only',
    note: 'Dead/optional adapter with dynamic import; no .vrm avatar ships and loadVrmAvatar has no caller.',
  },
  {
    pkg: 'stats-gl',
    version: '4.2.3',
    layer: 'WebGPU Renderer & VFX',
    role: 'Live GPU/CPU frame-time & draw-call telemetry overlay toggled from Debug Console',
    module: 'src/game/hud/statsOverlay.ts',
    readsFrom: ['three'],
    feedsInto: [],
    wiring: 'game',
    note: 'Created at boot outside test mode; shown with TOGGLE STATS-GL.',
  },
  // Physics & Navigation
  {
    pkg: '@dimforge/rapier3d-compat',
    version: '0.21.0',
    layer: 'Physics & Navigation',
    role: 'WASM 3D rigid-body & collider physics adapter (lazy-loaded on demand; not booted by default)',
    module: 'src/engine/physics/rapier.ts',
    readsFrom: ['koota'],
    feedsInto: ['three'],
    wiring: 'adapter-only',
    note: 'Not loaded or stepped during normal boot (saves 4.3 MB WASM); run on demand from Library Lab.',
  },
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
    pkg: 'three-pathfinding',
    version: '1.3.0',
    layer: 'Physics & Navigation',
    role: 'NavMesh zone built from the hex floor geometry; path queries not wired yet',
    module: 'src/engine/navigation/pathfinder.ts',
    readsFrom: ['three'],
    feedsInto: ['yuka'],
    wiring: 'partial',
    note: 'A navmesh zone is built per level, but no game code queries paths yet.',
  },
  // UI, Data Viz & Motion
  {
    pkg: 'd3',
    version: '7.9.2',
    layer: 'UI, Data Viz & Motion',
    role: '6-axis Combat Telemetry Radar Chart & interactive 3D-projected K-04 articulated avatar rig in Inventory',
    module: 'src/game/hud/inventoryViz.ts',
    readsFrom: ['zustand'],
    feedsInto: [],
    wiring: 'game',
  },
  {
    pkg: 'gsap',
    version: '3.15.1',
    layer: 'UI, Data Viz & Motion',
    role: 'Swiss-editorial kinetic typography (split-char title reveal, tracking collapses, staggered menus)',
    module: 'src/engine/gsapUi.ts',
    readsFrom: ['zustand'],
    feedsInto: [],
    wiring: 'partial',
    note: 'animateDialogReveal, animatePlaceBanner and animateStreakPulse have callers; animateTitleScreen has none.',
  },
  {
    pkg: 'motion',
    version: '15.0.3',
    layer: 'UI, Data Viz & Motion',
    role: 'Logarithmic UI panel & scalar micro-transition primitives',
    module: 'src/engine/motion.ts',
    readsFrom: [],
    feedsInto: ['gsap'],
    wiring: 'game',
  },
  {
    pkg: 'animejs',
    version: '5.1.0',
    layer: 'UI, Data Viz & Motion',
    role: '3D Three.js actor hit-squash & spawn-pop spring tweens',
    module: 'src/engine/animeThree.ts',
    readsFrom: ['nanoevents'],
    feedsInto: ['three'],
    wiring: 'partial',
    note: 'pulseHitSquash has a caller; pulseSpawnPop has none.',
  },
  {
    pkg: '@fontsource/noto-sans',
    version: '5.3.1',
    layer: 'UI, Data Viz & Motion',
    role: 'Bundled clean sans-serif fallback font alongside Bodoni Moda, Inter & IBM Plex Mono',
    module: 'src/game/hud/index.ts, src/game/hud/hud.css',
    readsFrom: [],
    feedsInto: [],
    wiring: 'core',
  },
  // Audio & Narrative
  {
    pkg: 'inkjs',
    version: '2.4.0',
    layer: 'Audio & Narrative',
    role: 'Branching narrative runtime executing compiled public/story/collex.json (story director)',
    module: 'src/game/story/index.ts, src/game/story/narrator.ts',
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
    version: '5.1.0',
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
    feedsInto: ['three.quarks', 'animejs', 'tone', 'zzfx'],
    wiring: 'core',
  },
  {
    pkg: 'idb-keyval',
    version: '6.3.0',
    layer: 'State, Bus & Persistence',
    role: 'IndexedDB persistence for settings, run telemetry, and character save slots',
    module: 'src/game/storage.ts',
    readsFrom: ['zod', 'koota'],
    feedsInto: ['koota'],
    wiring: 'game',
  },
];
