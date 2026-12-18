/**
 * Costume table: how each role is re-dressed from the colourful source figures into the dark,
 * wet dystopia. One row per role; the re-material (rematerial.ts) turns a row into one shared
 * TSL material. Everyone is a provisioned actor in costume, so a "costume" is all that changes.
 *
 * Colours are linear-agnostic hex; the material converts them. `pattern` names a procedural mask
 * evaluated in bind-pose body coordinates (see rig.ts):
 * - seam:     one thin vertical emissive seam down the front of the coat (K-04)
 * - chevron:  black hazard chevrons over a crash-test grey/yellow body (stand-ins)
 * - strips:   emissive bands on arms and legs (runners)
 * - plates:   riot plating with small marker lights at shoulders and helmet (enforcers)
 * - hazmat:   stained suit with an emissive chest band and glowing optics (heretics)
 * - civilian: saturated texels of the source keep one accent colour (vendors)
 * - plain:    nothing (extras in coveralls)
 */
import type { CharacterId } from '../../../engine/assets/manifest';

export type Role =
  | 'player'
  | 'standin'
  | 'runner'
  | 'enforcer'
  | 'heretic'
  | 'understudy'
  | 'merchant'
  | 'gaffer'
  | 'supervisor'
  | 'actor';

export type Pattern = 'seam' | 'chevron' | 'strips' | 'plates' | 'hazmat' | 'civilian' | 'plain';

export interface Costume {
  /** Colour at texture luminance 0 and 1: the source texture survives only as light and dark. */
  dark: number;
  light: number;
  /** Secondary fabric used by some patterns (stand-in yellow limbs). */
  second: number;
  /** Emissive accent colour and its strength (paint colours of GAME.md). */
  accent: number;
  accentGain: number;
  pattern: Pattern;
  /** Eyes and visors. */
  eyes: number;
  eyeGain: number;
  roughness: number;
  metalness: number;
  /** Fresnel rim picking up neon on wet fabric, colour and strength. */
  rim: number;
  rimGain: number;
  /** Fabric weave relief (0..1) and its frequency in figure heights. */
  weave: number;
  weaveScale: number;
  /** Armour panel relief (0..1) and panels per figure height. */
  panel: number;
  panelScale: number;
  /** Strength of the procedural bump on the normal. */
  bump: number;
  /** How wet upward surfaces get (0..1): darker, glossier, rain streaks. */
  wet: number;
  /** Body colour multiplier after wetness (default 0.8). */
  dim?: number;
}

/** Surface defaults: fabric with a light weave, no panels. */
const FABRIC = { weave: 1, weaveScale: 150, panel: 0, panelScale: 5, bump: 0.9, wet: 0.8 } as const;
const ARMOUR = { weave: 0.25, weaveScale: 160, panel: 1, panelScale: 6, bump: 1.0, wet: 0.85 } as const;

export const COSTUMES: Record<Role, Costume> = {
  player: {
    dark: 0x07080a,
    light: 0x2c323a,
    second: 0x14171c,
    accent: 0x18e0d0,
    accentGain: 4.2,
    pattern: 'seam',
    eyes: 0x18e0d0,
    eyeGain: 2.2,
    roughness: 0.4,
    metalness: 0.3,
    rim: 0x40f0ff,
    rimGain: 1.8,
    dim: 0.55,
    ...FABRIC,
    panel: 0.45,
    panelScale: 4,
  },
  standin: {
    dark: 0x0e0f0e,
    light: 0x3c3e3a,
    second: 0x6a520c,
    accent: 0xffb347,
    accentGain: 0.9,
    pattern: 'chevron',
    eyes: 0xffb347,
    eyeGain: 1.4,
    roughness: 0.62,
    metalness: 0.0,
    rim: 0xffd9a0,
    rimGain: 0.7,
    ...FABRIC,
    weave: 0.6,
  },
  runner: {
    dark: 0x060608,
    light: 0x24222c,
    second: 0x121018,
    accent: 0xff2e88,
    accentGain: 3.4,
    pattern: 'strips',
    eyes: 0xff2e88,
    eyeGain: 2.6,
    roughness: 0.32,
    metalness: 0.2,
    rim: 0xff4aa0,
    rimGain: 1.1,
    ...FABRIC,
    weaveScale: 190,
  },
  enforcer: {
    dark: 0x05080f,
    light: 0x27324c,
    second: 0x0d1426,
    accent: 0xffb347,
    accentGain: 4.0,
    pattern: 'plates',
    eyes: 0xffb347,
    eyeGain: 2.4,
    roughness: 0.36,
    metalness: 0.45,
    rim: 0xffa040,
    rimGain: 1.0,
    ...ARMOUR,
  },
  heretic: {
    dark: 0x120b03,
    light: 0x5a4218,
    second: 0x3a2a10,
    accent: 0x7a3cff,
    accentGain: 3.6,
    pattern: 'hazmat',
    eyes: 0xa070ff,
    eyeGain: 3.0,
    roughness: 0.5,
    metalness: 0.05,
    rim: 0x9a60ff,
    rimGain: 1.1,
    ...FABRIC,
    weave: 1,
    weaveScale: 110,
  },
  understudy: {
    dark: 0x0a0a0c,
    light: 0x3a2a30,
    second: 0x3a3a40,
    accent: 0xd1123f,
    accentGain: 4.2,
    pattern: 'plates',
    eyes: 0xd1123f,
    eyeGain: 3.4,
    roughness: 0.48,
    metalness: 0.22,
    rim: 0xff2050,
    rimGain: 1.3,
    ...ARMOUR,
    panelScale: 4,
  },
  merchant: {
    dark: 0x141210,
    light: 0x6a6660,
    second: 0x2a2724,
    accent: 0xffb347,
    accentGain: 0.7,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xffd9a0,
    rimGain: 0.2,
    ...FABRIC,
  },
  gaffer: {
    dark: 0x101214,
    light: 0x5e6266,
    second: 0x24282c,
    accent: 0x18e0d0,
    accentGain: 0.7,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xa0fff4,
    rimGain: 0.2,
    ...FABRIC,
    weaveScale: 120,
  },
  supervisor: {
    dark: 0x121014,
    light: 0x625c68,
    second: 0x28242c,
    accent: 0xff2e88,
    accentGain: 0.7,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xff9ac4,
    rimGain: 0.2,
    ...FABRIC,
  },
  actor: {
    dark: 0x121416,
    light: 0x484c50,
    second: 0x3a3d40,
    accent: 0xe8e8e8,
    accentGain: 0.4,
    pattern: 'plain',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.7,
    metalness: 0.0,
    rim: 0xc0c8d0,
    rimGain: 0.15,
    ...FABRIC,
    weave: 0.7,
  },
};

/** Elite rim colour (crimson stage light) and strength. */
export const ELITE_RIM = { color: 0xd1123f, gain: 2.2 } as const;
/** Dissolve: foam colour of the corpse remains and the glowing edge. */
export const DISSOLVE = { foam: 0x24282b, edge: 0x8ff6ee, edgeGain: 1.6, scale: 9 } as const;

/** Character mesh worn by the hub roles. */
export const ROLE_MESH: Partial<Record<Role, CharacterId>> = {
  player: 'auditor',
  merchant: 'merchant',
  gaffer: 'gaffer',
  supervisor: 'supervisor',
  actor: 'actor',
};
