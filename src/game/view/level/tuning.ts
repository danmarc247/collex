/**
 * Level view tuning: every look number of the level renderer in one table.
 *
 * Colours are 0xRRGGBB in sRGB (palette from GAME.md, Quality bar, Look). Distances in metres,
 * times in seconds, intensities in three.js physical units unless noted. Tier-dependent counts
 * and switches are in `TIER`. Change values here, not in the modules.
 */
import type { SurfaceId } from '../../../engine/assets/manifest';
import type { TierName } from '../../../engine/quality';
import { Surface } from '../../../sim/level/schema';

export const PALETTE = {
  night: 0x07090c,
  wetConcrete: 0x2a2e33,
  sodium: 0xffb347,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  ochre: 0xc8922a,
  ultraviolet: 0x7a3cff,
} as const;

/**
 * Light colour grading (lights/palette.ts): every level light is snapped to one of these
 * swatches, one key family per room plus at most one neon accent.
 */
export const LIGHT_GRADE = {
  swatch: {
    sodium: 0xffa43a,
    cyan: 0x18e0d0,
    magenta: 0xff2e88,
    crimson: 0xd1123f,
    ultraviolet: 0x7a3cff,
    /** Failing fluorescent tube: never clean white, a little green-blue. */
    fluoro: 0xb8e8d8,
  },
  /** Barrel fires keep a deeper orange than sodium. */
  fire: 0xff7a2a,
  /** Score multipliers: rare colours rarely lead a room. */
  familyWeight: {
    sodium: 1.25,
    cyan: 1,
    magenta: 1,
    crimson: 0.35,
    ultraviolet: 0.55,
    fluoro: 0.8,
  } as Record<string, number>,
  /** Per-theme preference (multiplies the room score). */
  themeBias: {
    tenement: { sodium: 1.3, magenta: 1.2, fluoro: 0.6 },
    foundry: { sodium: 1.4, cyan: 1.1, fluoro: 0.7 },
    stacks: { cyan: 1.3, ultraviolet: 1.1, sodium: 0.9 },
    hub: { fluoro: 1.0, cyan: 1.2, sodium: 1.1 },
    reference: { sodium: 1.3 },
  } as Record<string, Partial<Record<string, number>>>,
  themeKey: {
    tenement: 'sodium',
    foundry: 'sodium',
    stacks: 'cyan',
    hub: 'sodium',
    reference: 'sodium',
  } as Record<string, string>,
  /** A crimson or ultraviolet key must beat the runner-up by this factor. */
  rareMargin: 2.2,
  /** Emergency lamps and fluoro tubes are dimmed (they are fill, not key). */
  emergencyDim: 0.45,
  fluoroDim: 0.75,
} as const;

/** Sky, fog and ambient fill. */
export const ATMOSPHERE = {
  background: 0x030508,
  /** Fog colour near the ground and up high (night blue). */
  fogColor: 0x070c16,
  fogHighColor: 0x0a1222,
  /** Exponential distance fog density per metre. */
  fogDensity: 0.016,
  /** Height fog: extra density below this height (metres) and its strength. */
  heightFogTop: 0.9,
  heightFogDensity: 0.05,
  /** Fog toward the void below the map (thick rain-filled abyss). */
  abyssFogDensity: 0.09,
  hemiSky: 0x2a4666,
  hemiGround: 0x0c1118,
  hemiIntensity: 1.1,
  /** scene.environmentIntensity of the generated neon environment. */
  environmentIntensity: 0.5,
} as const;

/** The real city far below the set (atmosphere/abyss.ts). Metres unless noted. */
export const ABYSS = {
  depth: 38,
  /** Extra plane size around the level on each side. */
  margin: 120,
  block: 11,
  street: 2.4,
  window: 0.55,
  /** Base share of lit windows (scaled per block). */
  litShare: 0.12,
  windowGain: 0.3,
  streetGain: 0.45,
  /** Rain haze over the city, 0..1. */
  haze: 0.74,
} as const;

/** Wall dressing (pipes, conduits, vents, boxes, AC units, lamps): shares of picks per slot. */
export const DRESSING = {
  /** Shortest face run that gets dressing (metres). */
  minRun: 2.5,
  /** Mean gap between items (metres). */
  gap: 2.2,
  pipe: 0.2,
  conduit: 0.2,
  vent: 0.14,
  breaker: 0.12,
  ac: 0.1,
  /** Chance of a lamp in a slot that rolled none of the above. */
  lamp: 0.35,
};

/** Sparks from dying and strobing fixtures. */
export const SPARKS = {
  maxLamps: 10,
  perLamp: 14,
  /** Seconds between showers of one lamp. */
  periodMin: 2.2,
  periodMax: 5.5,
  lifeMin: 0.35,
  lifeMax: 1.1,
  speedMin: 0.4,
  speedMax: 1.8,
  upMin: -0.4,
  upSpread: 1.6,
  gravity: 9.8,
  /** Horizontal slow-down per second once sliding. */
  friction: 1.1,
  /** Streak length per m/s of speed, and width (metres). */
  streak: 0.05,
  width: 0.018,
  gain: 6,
};

/** Rare lightning far over the city (ticks at 60 per second). */
export const LIGHTNING = {
  /** Window length; at most one flash per window. */
  window: 60 * 16,
  /** Share of windows with a flash. */
  chance: 0.4,
  /** Flash length and the gap to its second stroke (ticks). */
  length: 48,
  gap: 9,
  /** Extra hemisphere fill at full flash (multiplier of the normal fill). */
  fillGain: 2.2,
  /** Flash colour over the city haze. */
  color: 0xa8c4ff,
  skyGain: 0.55,
};

/** The one shadow-casting "sodium floodlight" key light. */
export const KEY_LIGHT = {
  color: 0xffb070,
  intensity: 1.5,
  /** Direction the light comes from (normalised in code). */
  from: { x: -0.55, y: 1, z: -0.35 },
  distance: 30,
  /** Half size of the shadow frustum. */
  halfSize: 15,
  near: 1,
  far: 70,
  bias: -0.0006,
  normalBias: 0.02,
} as const;

/** Surface kinds of the floor: which PBR sets, how they are tinted, how wet they get. */
export interface FloorLook {
  set: SurfaceId;
  /** Second set blended in organic patches and rectangular repairs (mid and high). */
  setB: SurfaceId | null;
  /** Share of the second set, 0..1. */
  blendB: number;
  /** Target mean albedo (sRGB hex). */
  tint: number;
  tintB: number;
  /** Rain dampness of the dry ground, 0..1: pulls roughness toward GROUND.dampRoughness. */
  damp: number;
  /** Variation kept from the scan (0 flat .. 1 full, > 1 exaggerated). */
  contrast: number;
  /** Puddle bias -1 (dry) .. 1 (all water). */
  wet: number;
  /** Roughness of dry ground (multiplied with the ORM roughness). */
  roughness: number;
  /** Roughness inside puddles. */
  wetRoughness: number;
  /** Albedo multiplier inside puddles (water darkens). */
  wetDarken: number;
  /** Normal map strength. */
  normalScale: number;
  metalness: number;
  /** Procedural grate slots (dark drainage gaps). */
  grate: boolean;
}

export const FLOOR: Record<number, FloorLook> = {
  [Surface.ASPHALT]: {
    set: 'asphalt_wet',
    setB: 'asphalt_cracked',
    blendB: 0.22,
    tint: 0x3d4045,
    tintB: 0x55575a,
    damp: 0.85,
    contrast: 1.35,
    wet: 0.12,
    roughness: 0.95,
    wetRoughness: 0.03,
    wetDarken: 0.45,
    normalScale: 1.8,
    metalness: 0,
    grate: false,
  },
  [Surface.CONCRETE]: {
    set: 'concrete_stained',
    setB: 'concrete_floor',
    blendB: 0.3,
    tint: 0x4c4e52,
    tintB: 0x3a3c40,
    damp: 0.7,
    contrast: 1.3,
    wet: -0.05,
    roughness: 0.92,
    wetRoughness: 0.05,
    wetDarken: 0.5,
    normalScale: 1.6,
    metalness: 0,
    grate: false,
  },
  [Surface.GRATE]: {
    set: 'metal_floor',
    setB: 'rust_panel',
    blendB: 0.3,
    tint: 0x4a4744,
    tintB: 0x4a2c1c,
    damp: 0.55,
    contrast: 1.25,
    wet: -0.2,
    roughness: 0.7,
    wetRoughness: 0.12,
    wetDarken: 0.65,
    normalScale: 1.6,
    metalness: 0.6,
    grate: true,
  },
  [Surface.LINOLEUM]: {
    set: 'concrete_panel',
    setB: 'tiles_dirty',
    blendB: 0.38,
    tint: 0x3e4442,
    tintB: 0x3a3f3e,
    damp: 0.35,
    contrast: 1.1,
    wet: -0.35,
    roughness: 0.55,
    wetRoughness: 0.08,
    wetDarken: 0.7,
    normalScale: 1.1,
    metalness: 0,
    grate: false,
  },
  [Surface.FLOODED]: {
    set: 'concrete_stained',
    setB: 'asphalt_cracked',
    blendB: 0.3,
    tint: 0x2a2e31,
    tintB: 0x222528,
    damp: 1,
    contrast: 1.0,
    wet: 1.2,
    roughness: 0.8,
    wetRoughness: 0.015,
    wetDarken: 0.35,
    normalScale: 1.0,
    metalness: 0,
    grate: false,
  },
  [Surface.PLYWOOD]: {
    set: 'plywood',
    setB: null,
    blendB: 0,
    tint: 0x4e3d2a,
    tintB: 0x4e3d2a,
    damp: 0.25,
    contrast: 1.1,
    wet: -0.45,
    roughness: 0.85,
    wetRoughness: 0.15,
    wetDarken: 0.65,
    normalScale: 1.3,
    metalness: 0,
    grate: false,
  },
};

/** Procedural ground detail shared by all floor kinds. */
export const GROUND = {
  /** Parallax shift (texture repeats) and the darkening of low spots (1 = none), detailed tiers. */
  parallax: 0.035,
  cavity: 0.55,
  /** Large-scale brightness variation (metres per feature, strength). */
  macroScale: 23,
  macro: 0.45,
  /** Grime toward walls: width (metres) and darkening. */
  grimeWidth: 0.9,
  grime: 0.6,
  /** Water gathering along wall bases (adds to the puddle bias). */
  gutter: 0.55,
  /** Water around drains. */
  drainWet: 1.1,
  /** Procedural crack network (noise B): density scale and darkening. */
  crackScale: 9,
  crack: 0.55,
  /** Wet trails (flowing water) outside puddles. */
  trail: 0.55,
  /** Contact grime under props. */
  contact: 0.55,
  /** Roughness of damp ground (everything outdoors is wet in this rain). */
  dampRoughness: 0.32,
  /** Oil sheen strength (iridescence, detailed tiers). */
  oilSheen: 0.9,
} as const;

/**
 * Floor decals (floor/decalMap.ts) and the shared decal atlas (kit/atlas.ts). Densities are
 * "one per N floor cells". Words are stencilled on floors; they are set dressing, not UI.
 */
export const DECALS = {
  atlasSeed: 4242,
  tagText: 'PROP 0417',
  /** Paint colours by id (sRGB): worn white, traffic yellow, cyan tape, magenta tape, red. */
  colors: [0xc9c6bb, 0xd9a21b, 0x18e0d0, 0xff2e88, 0xb8202f],
  drainEvery: 38,
  oilEvery: 26,
  crackEvery: 14,
  tapeEvery: 34,
  tyreEvery: 120,
  /** Share of rooms that get painted edge lines. */
  edgeLineRooms: 0.35,
  /** Rooms at least this many cells get a stencilled sector number. */
  numberMinArea: 30,
  words: {
    start: 'SET',
    exit: 'EXIT',
    vendor: 'HOLD',
    combat: ['MARK', 'CUE', 'TAKE', 'HOLD'],
  } as Record<string, string | string[]>,
  /** Decal wear: 0 crisp .. 1 nearly gone (per decal it is randomised up to this). */
  wear: 0.55,
} as const;

/** Wall field (floor/fieldMap.ts): texels per metre and the distances it encodes. */
export const FIELD = {
  texelsPerMetre: 4,
  /** Distance to the nearest wall that maps to 1 (metres). */
  wallRange: 2.5,
  /** Radius of the wet patch around a drain (metres). */
  drainRange: 1.6,
} as const;

/** Water on the floor. */
export const WATER = {
  puddleFrequency: 0.19,
  puddleRim: 0.12,
  rippleDensity: 1.6,
  rippleSpeed: 0.9,
  rippleStrength: 0.35,
  /** Big slow swell on flooded floors. */
  swellFrequency: 0.55,
  swellSpeed: 0.25,
  swellStrength: 0.06,
} as const;

/** Paint left on the floor by kills and spills. */
export const PAINT = {
  /** Pixels per metre of the paint texture (capped by maxSize). */
  pixelsPerMetre: 8,
  maxSize: 1024,
  /** Colours by Paint id (index), sRGB. Index 0 unused. */
  colors: [0x000000, 0x18e0d0, 0xd1123f, 0xc8922a, 0xffb347, 0xe8ecef, 0x9aa1a6, 0x07060a],
  /** Emissive gain per paint id (bioluminescent paint glows, foam and void do not). */
  glow: [0, 0.3, 0.1, 0.08, 0.14, 0.05, 0.01, 0],
  roughness: 0.3,
  /** Clearcoat roughness on paint (detailed tiers): the sharp highlight. */
  coatRoughness: 0.12,
  /** Pigment albedo multiplier (keeps saturation under control). */
  pigment: 0.72,
  /** Darkening of the pooled rim of a splat. */
  rimDarken: 0.62,
  /** Brightening of the domed middle of a splat. */
  domeLift: 0.15,
  /** Wet glint of the key light on the film: gain and tightness. */
  glint: 0.35,
  glintPower: 90,
  /** Coverage cut: threshold, its noise swing, edge softness, noise scale (metres). */
  threshold: 0.4,
  edgeNoise: 0.45,
  edgeSoft: 0.035,
  edgeScale: 1.1,
  /** Fine grain scale (per metre) and its normal strength. */
  grainScale: 3.1,
  grainRelief: 0.12,
  /** Normal tilt from paint thickness (detailed tiers), extra at the rim. */
  relief: 4.5,
  rimRelief: 3.2,
  /** Drips and speckles per splat. */
  speckles: 20,
  drips: 7,
} as const;

/** Walls. */
export const WALLS = {
  height: 2.6,
  tint: 0x4a4d52,
  /** Scan variation kept (> 1 exaggerates stains and pores). */
  contrast: 1.35,
  normalScale: 1.6,
  /** Parallax shift (texture repeats) and darkening of low spots, detailed tiers. */
  parallax: 0.04,
  cavity: 0.6,
  /** Darkening of the lowest metre (grime, splash-back). */
  grime: 0.6,
  /** Wet streaks running down from the cap. */
  streaks: 0.55,
  /** Plinth: height and how far it stands out. */
  plinthHeight: 0.28,
  plinthDepth: 0.06,
  plinthColor: 0x15171a,
  /** Cap (coping): thickness, overhang, rise above the top, inset over the top. */
  capHeight: 0.08,
  capDepth: 0.07,
  capRise: 0.03,
  capInset: 0.05,
  capColor: 0x3a3d40,
  /** Cold rim light on the cap: colour and emissive strength. */
  rimColor: 0x5a6068,
  rimGain: 0.05,
  topColor: 0x090b0e,
  /** Set backs (faces onto the void): how far below the floor they hang. */
  backDrop: 3.2,
  backTint: 0x4a3826,
  skirtColor: 0x101215,
  /** Panel grid of the faces (metres) and share of panels per decoration. */
  panelWidth: 2.4,
  panelHeight: 1.2,
  windowShare: 0.14,
  posterShare: 0.16,
  paintBandShare: 0.22,
  stencilShare: 0.12,
  /** Emissive of lit window interiors (warm and cyan). */
  windowWarm: 0xffa040,
  windowCold: 0x30d8e0,
  windowGain: 2.4,
  /** Poster ink colours (sRGB), muted. */
  posterInks: [0x8a1f3a, 0x1f6a70, 0xb07a22, 0x3a2a6a, 0xc9c6bb, 0x1a1a1e],
  /** Painted lower band colours. */
  bandColors: [0x1d3a3c, 0x3a1d24, 0x2a2e1c, 0x1c2230],
  /** Line-of-sight fade tube (metres). */
  fadeInner: 1.4,
  fadeOuter: 3.2,
  /** Height of the focus point the camera looks at. */
  focusHeight: 1.0,
} as const;

/** Real point lights assigned to the level lights near the focus. */
export const LIGHT_POOL = {
  /** Metres of advantage an already assigned light keeps (hysteresis). */
  hysteresis: 2.5,
  /** Seconds for a slot to fade out or in when reassigned. */
  fade: 0.18,
  /** Multiplier from level intensity to PointLight intensity. */
  intensityScale: 26,
  /** Per light kind multiplier (signs and screens are decoration, lamps light the room). */
  kindScale: {
    tube: 0.8,
    sign: 0.6,
    flood: 0.85,
    crt: 0.45,
    sodium: 0.8,
    barrel_fire: 0.9,
    emergency: 0.7,
  } as Record<string, number>,
  /** Multiplier on the level radius for the PointLight distance. */
  distanceScale: 1.35,
  decay: 2,
} as const;

/** Fake light: footprints under fixtures and their reflection streaks on wet floor. */
export const GLOW = {
  /** Footprint gain per light kind. */
  kindGain: {
    tube: 0.2,
    sign: 0.15,
    flood: 0.24,
    crt: 0.12,
    sodium: 0.26,
    barrel_fire: 0.22,
    emergency: 0.1,
  } as Record<string, number>,
  /** Footprint brightness on water and on dry ground. */
  wetBoost: 1.1,
  dryShare: 0.45,
  /** Footprint left under a light that also has a real light (0 hides it). */
  poolUnderReal: 0.4,
  streakGain: 1.25,
  /** Streak strength on damp (not puddled) ground, times the surface wetness. */
  dampStreak: 0.75,
  /** Streak strength per kind: neon reads strongest. */
  streakKind: {
    tube: 0.5,
    sign: 1.1,
    flood: 0.55,
    crt: 0.7,
    sodium: 0.65,
    barrel_fire: 0.6,
    emergency: 0.45,
  } as Record<string, number>,
  streakWidth: 0.34,
  streakLength: 7,
  /** Emissive multiplier of fixture glowing parts. */
  fixtureEmissive: 3.2,
} as const;

/** Light shafts (soft cones) under flood and sodium lamps. */
export const SHAFTS = {
  gain: 0.045,
  /** Cone radius at the floor relative to the light height. */
  spread: 0.55,
} as const;

/** Rain and air. Counts per tier are in TIER. */
export const WEATHER = {
  /** Rain volume around the focus (metres). */
  rainRadius: 16,
  rainHeight: 9,
  rainSpeed: 15,
  rainLength: 0.45,
  rainWidth: 0.012,
  wind: { x: 1.6, z: 0.7 },
  rainColor: 0x9fb4cc,
  rainGain: 0.27,
  splashRadius: 11,
  splashSize: 0.32,
  splashRate: 2.6,
  splashGain: 0.55,
  mistGain: 0.022,
  mistColor: 0x5a6b80,
  moteGain: 0.9,
  steamGain: 0.16,
  litterColor: 0x1a1a1c,
} as const;

/** What each tier switches on. Low is the test tier: lean and deterministic. */
export interface TierLook {
  splashes: number;
  motes: number;
  mist: boolean;
  steamVents: number;
  litter: number;
  shafts: boolean;
  reflectionStreaks: boolean;
  /** Ground haze layer (height fog sheets). */
  haze: boolean;
  /** Projected light cookies (gobos) under some lamps. */
  gobos: boolean;
  /** Second ripple layer and parallax-style relief on walls. */
  detail: boolean;
  /** Props further than this from the camera focus (metres) are not drawn. */
  propRadius: number;
  /** Scanned prop models replace the code-built props (code-built stays the fallback). */
  propModels: boolean;
  /** Scanned models only this close to the focus; code-built stand-ins beyond (metres). */
  modelRadius: number;
  /** Most scanned clutter pieces scattered along walls (0: none). */
  clutter: number;
}

export const TIER: Record<TierName, TierLook> = {
  low: {
    splashes: 160,
    motes: 120,
    mist: false,
    steamVents: 4,
    litter: 0,
    shafts: true,
    reflectionStreaks: true,
    haze: false,
    gobos: false,
    detail: false,
    propRadius: 17,
    propModels: false,
    modelRadius: 0,
    clutter: 0,
  },
  mid: {
    splashes: 320,
    motes: 260,
    mist: true,
    steamVents: 8,
    litter: 40,
    shafts: true,
    reflectionStreaks: true,
    haze: true,
    gobos: true,
    detail: true,
    propRadius: 21,
    propModels: true,
    modelRadius: 10,
    clutter: 32,
  },
  high: {
    splashes: 520,
    motes: 480,
    mist: true,
    steamVents: 12,
    litter: 80,
    shafts: true,
    reflectionStreaks: true,
    haze: true,
    gobos: true,
    detail: true,
    propRadius: 30,
    propModels: true,
    modelRadius: 15,
    clutter: 64,
  },
};

/** Prop instancing: distance culling and the scanned-model swap. */
export const PROPS_LOOK = {
  /** Re-cull when the focus moved this far (metres). */
  cullStep: 1.5,
  /** Scanned models: albedo multiplier and roughness factor (darker, wetter than the source). */
  modelTint: 0x8a8d92,
  modelRoughness: 0.72,
  /** A model is fitted to the code-built footprint; outside this scale range the kind keeps the code-built prop. */
  minScale: 0.65,
  maxScale: 1.7,
  /** Height of the fitted model may exceed the code-built prop by this factor. */
  heightAllowance: 1.35,
};

/** Scanned clutter scattered along walls and in corners (mid and high). */
export const CLUTTER = {
  ids: [
    'clutter_cardboard_box',
    'clutter_jerrycan',
    'clutter_propane_tank',
    'clutter_tyre',
    'clutter_generator',
    'clutter_toolbox',
    'clutter_wet_floor_sign',
    'clutter_trashbag',
    'clutter_extinguisher',
    'clutter_plastic_crate',
    'clutter_boombox',
    'clutter_barrel_stove',
    'clutter_trash_cans',
  ] as const,
  /** Kinds used per level (each kind is one draw call). */
  kindsPerLevel: 6,
  /** One piece per this many floor cells, before the tier cap. */
  cellsPerPiece: 26,
  /** Gap between a piece and its wall (metres). */
  wallGap: 0.06,
  /** Keep this far from start, exit and stations (cells). */
  keepClear: 3,
  /** Random yaw (radians, either way). */
  yawJitter: 0.35,
  /** Clutter is drawn this much further out than the scanned prop models (metres). */
  extraRadius: 5,
  /** Shadows from clutter (one extra pass per kind). */
  castShadow: false,
};

/** Station landmarks. */
export const STATIONS = {
  exitClosed: 0xffb347,
  exitOpen: 0x18e0d0,
  beacon: 0xffa020,
} as const;
