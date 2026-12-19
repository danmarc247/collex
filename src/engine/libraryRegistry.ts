/**
 * Exhaustive Loaded-Library Architecture Registry.
 *
 * Single source of truth for the `Tab` Debug Console ("LIBRARIES & GRAPH" tab) and
 * architecture documentation: lists every runtime & build library, its exact pinned
 * version, layer, role, and upstream/downstream relationships across the engine.
 */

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
  },
  {
    pkg: 'zod',
    version: '4.6.7',
    layer: 'Simulation & ECS',
    role: 'Runtime schema validation for Level grids, save payloads, and item/economy definitions',
    module: 'src/sim/level/schema.ts, src/engine/save.ts',
    readsFrom: [],
    feedsInto: ['koota', 'idb-keyval'],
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
  },
  {
    pkg: 'yuka',
    version: '0.7.8',
    layer: 'AI, Steering & Rules',
    role: 'Headless autonomous agent EntityManager, Vehicle locomotion, flocking & encounter coordination',
    module: 'src/sim/ai/yukaAgent.ts',
    readsFrom: ['@yantra-core/sutra', 'koota'],
    feedsInto: ['koota'],
  },
  {
    pkg: 'kompute',
    version: '1.13.0',
    layer: 'AI, Steering & Rules',
    role: 'Pure-JS spatial steering impulse solver (Arrive, Seek, Pack Separation) for high-density squads',
    module: 'src/sim/ai/komputeSteering.ts',
    readsFrom: ['@yantra-core/sutra', 'koota'],
    feedsInto: ['koota'],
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
  },
  {
    pkg: 'simplex-noise',
    version: '4.0.3',
    layer: 'Procedural Generation',
    role: '3-octave fBm elevation & moisture fields for organic biome drainage banding (FLOODED -> GRATE -> SLAB)',
    module: 'src/sim/level/generate.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
  },
  {
    pkg: 'labyrinthos',
    version: '1.1.2',
    layer: 'Procedural Generation',
    role: 'Procedural maze & dungeon topology generator adapter for macro-scale 6-12x hex zones',
    module: 'src/sim/level/labyrinthosAdapter.ts',
    readsFrom: ['pure-rand'],
    feedsInto: ['koota', 'zod'],
  },
  // WebGPU Renderer & VFX
  {
    pkg: 'three',
    version: '0.187.0',
    layer: 'WebGPU Renderer & VFX',
    role: 'WebGPURenderer + TSL node materials + PCF dynamic shadows + WebGL 2 fallback (?forceWebGL=1)',
    module: 'src/engine/renderer.ts, src/engine/look.ts, src/game/view/**',
    readsFrom: ['koota', 'three-mesh-bvh', 'three.quarks', '@pixiv/three-vrm', 'animejs'],
    feedsInto: ['stats-gl'],
  },
  {
    pkg: 'three.quarks',
    version: '0.18.0',
    layer: 'WebGPU Renderer & VFX',
    role: 'WebGPU-native batched GPU particle engine (three.quarks/webgpu) for combat sparks & impacts',
    module: 'src/game/view/fx/quarks.ts',
    readsFrom: ['nanoevents', 'koota'],
    feedsInto: ['three'],
  },
  {
    pkg: '@pixiv/three-vrm',
    version: '3.6.1',
    layer: 'WebGPU Renderer & VFX',
    role: 'VRM 1.0 humanoid avatar loader and spring-bone animation bridge',
    module: 'src/game/view/actors/vrmLoader.ts',
    readsFrom: [],
    feedsInto: ['three'],
  },
  {
    pkg: 'stats-gl',
    version: '4.2.3',
    layer: 'WebGPU Renderer & VFX',
    role: 'Live GPU/CPU frame-time & draw-call telemetry overlay toggled from Debug Console',
    module: 'src/game/hud/statsOverlay.ts',
    readsFrom: ['three'],
    feedsInto: [],
  },
  // Physics & Navigation
  {
    pkg: '@dimforge/rapier3d-compat',
    version: '0.21.0',
    layer: 'Physics & Navigation',
    role: 'WASM 3D rigid-body & collider physics world synced with level geometry',
    module: 'src/engine/physics/rapier.ts',
    readsFrom: ['koota'],
    feedsInto: ['three'],
  },
  {
    pkg: 'three-mesh-bvh',
    version: '0.10.1',
    layer: 'Physics & Navigation',
    role: 'Accelerated BVH spatial raycasting & mesh collision bounds built once per static floor/wall',
    module: 'src/engine/physics/bvh.ts',
    readsFrom: ['three'],
    feedsInto: ['three'],
  },
  {
    pkg: 'three-pathfinding',
    version: '1.3.0',
    layer: 'Physics & Navigation',
    role: 'NavMesh polygon zone builder & A* path queries over generated hex floor geometry',
    module: 'src/engine/navigation/pathfinder.ts',
    readsFrom: ['three'],
    feedsInto: ['yuka'],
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
  },
  {
    pkg: 'gsap',
    version: '3.15.1',
    layer: 'UI, Data Viz & Motion',
    role: 'Swiss-editorial kinetic typography (split-char title reveal, tracking collapses, staggered menus)',
    module: 'src/engine/gsapUi.ts',
    readsFrom: ['zustand'],
    feedsInto: [],
  },
  {
    pkg: 'motion',
    version: '15.0.3',
    layer: 'UI, Data Viz & Motion',
    role: 'Logarithmic UI panel & scalar micro-transition primitives',
    module: 'src/engine/motion.ts',
    readsFrom: [],
    feedsInto: ['gsap'],
  },
  {
    pkg: 'animejs',
    version: '5.1.0',
    layer: 'UI, Data Viz & Motion',
    role: '3D Three.js actor hit-squash & spawn-pop spring tweens',
    module: 'src/engine/animeThree.ts',
    readsFrom: ['nanoevents'],
    feedsInto: ['three'],
  },
  {
    pkg: '@fontsource/noto-sans',
    version: '5.3.1',
    layer: 'UI, Data Viz & Motion',
    role: 'Bundled clean sans-serif fallback font alongside Bodoni Moda, Inter & IBM Plex Mono',
    module: 'src/game/hud/index.ts, src/game/hud/hud.css',
    readsFrom: [],
    feedsInto: [],
  },
  // Audio & Narrative
  {
    pkg: 'inkjs',
    version: '2.4.0',
    layer: 'Audio & Narrative',
    role: 'Branching sci-fi narrative runtime executing compiled public/story/collex.json',
    module: 'src/sim/story/story.ts',
    readsFrom: ['koota'],
    feedsInto: ['zustand', 'nanoevents'],
  },
  {
    pkg: 'tone',
    version: '15.1.22',
    layer: 'Audio & Narrative',
    role: 'Procedural atmospheric drone & environmental rain/ambience synthesizer (non-music)',
    module: 'src/engine/audio/ambience.ts',
    readsFrom: ['nanoevents'],
    feedsInto: [],
  },
  {
    pkg: 'zzfx',
    version: '1.4.0',
    layer: 'Audio & Narrative',
    role: 'Zero-latency procedural combat, UI click, hit, and loot micro-SFX generator',
    module: 'src/engine/audio/sfx.ts',
    readsFrom: ['nanoevents'],
    feedsInto: [],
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
  },
  {
    pkg: 'zustand',
    version: '5.1.0',
    layer: 'State, Bus & Persistence',
    role: 'Unidirectional HUD view-model store written once per frame from ECS state',
    module: 'src/game/hud/index.ts',
    readsFrom: ['koota', 'xstate', 'inkjs'],
    feedsInto: ['d3', 'gsap'],
  },
  {
    pkg: 'nanoevents',
    version: '10.0.0',
    layer: 'State, Bus & Persistence',
    role: 'Zero-overhead typed in-memory event bus decoupling simulation events from VFX, audio & HUD',
    module: 'src/engine/bus.ts',
    readsFrom: ['koota'],
    feedsInto: ['three.quarks', 'animejs', 'tone', 'zzfx'],
  },
  {
    pkg: 'idb-keyval',
    version: '6.3.0',
    layer: 'State, Bus & Persistence',
    role: 'IndexedDB persistence for settings, run telemetry, and character save slots',
    module: 'src/engine/save.ts',
    readsFrom: ['zod', 'koota'],
    feedsInto: ['koota'],
  },
];
