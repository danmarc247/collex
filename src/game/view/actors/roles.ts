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
}

export const COSTUMES: Record<Role, Costume> = {
  player: {
    // ref-01.jpg: lean, stark monochrome charcoal/silver veiled rainwear + crisp white rim.
    dark: 0x050608,
    light: 0x8a8d94,
    second: 0x16181c,
    accent: 0xffffff,
    accentGain: 1.6,
    pattern: 'seam',
    eyes: 0xe6f8ff,
    eyeGain: 2.2,
    roughness: 0.42,
    metalness: 0.14,
    rim: 0xffffff,
    rimGain: 1.25,
  },
  standin: {
    // ref-13.jpg: high-contrast monochrome silver/charcoal sheared humanoid.
    dark: 0x060608,
    light: 0xa2a5ac,
    second: 0x26282e,
    accent: 0xffffff,
    accentGain: 0.9,
    pattern: 'chevron',
    eyes: 0x050506,
    eyeGain: 0.0,
    roughness: 0.55,
    metalness: 0.05,
    rim: 0xd8dce4,
    rimGain: 0.55,
  },
  runner: {
    // ref-41.jpg / ref-13.jpg: stark white-and-black kinetic performer with UV/crimson strips.
    dark: 0x040406,
    light: 0xd4d6dc,
    second: 0x121018,
    accent: 0x9b55ff,
    accentGain: 2.8,
    pattern: 'strips',
    eyes: 0xff2442,
    eyeGain: 2.4,
    roughness: 0.36,
    metalness: 0.12,
    rim: 0xb888ff,
    rimGain: 0.72,
  },
  enforcer: {
    // ref-24.jpg / ref-32.jpg: pitch-black & bleached-white chiaroscuro plated figure + crimson optics.
    dark: 0x030406,
    light: 0x9a9ea8,
    second: 0x0d1016,
    accent: 0xff2442,
    accentGain: 3.4,
    pattern: 'plates',
    eyes: 0xff2442,
    eyeGain: 2.8,
    roughness: 0.28,
    metalness: 0.52,
    rim: 0xffffff,
    rimGain: 0.65,
  },
  heretic: {
    // ref-24.jpg: dark monochrome ink cloak + ultraviolet/white filigree glow.
    dark: 0x060508,
    light: 0x86828c,
    second: 0x181420,
    accent: 0x8c4eff,
    accentGain: 3.2,
    pattern: 'hazmat',
    eyes: 0xffffff,
    eyeGain: 2.6,
    roughness: 0.44,
    metalness: 0.08,
    rim: 0xd4b8ff,
    rimGain: 0.4,
  },
  understudy: {
    dark: 0x141416,
    light: 0x6a6a70,
    second: 0x3a3a40,
    accent: 0xd1123f,
    accentGain: 4.2,
    pattern: 'plates',
    eyes: 0xd1123f,
    eyeGain: 3.4,
    roughness: 0.3,
    metalness: 0.35,
    rim: 0xff6080,
    rimGain: 0.5,
  },
  merchant: {
    dark: 0x141210,
    light: 0x6a6660,
    second: 0x2a2724,
    accent: 0xffb347,
    accentGain: 1.6,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xffd9a0,
    rimGain: 0.2,
  },
  gaffer: {
    dark: 0x101214,
    light: 0x5e6266,
    second: 0x24282c,
    accent: 0x18e0d0,
    accentGain: 1.6,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xa0fff4,
    rimGain: 0.2,
  },
  supervisor: {
    dark: 0x121014,
    light: 0x625c68,
    second: 0x28242c,
    accent: 0xff2e88,
    accentGain: 1.6,
    pattern: 'civilian',
    eyes: 0x1a1a1a,
    eyeGain: 0,
    roughness: 0.6,
    metalness: 0.05,
    rim: 0xff9ac4,
    rimGain: 0.2,
  },
  actor: {
    dark: 0x26282a,
    light: 0x7c8084,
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
  },
};

/** Elite rim colour (crimson stage light) and strength. */
export const ELITE_RIM = { color: 0xd1123f, gain: 2.2 } as const;
/** Dissolve: foam colour of the corpse remains and the glowing edge. */
export const DISSOLVE = { foam: 0x9a9c9e, edge: 0xe8fbff, edgeGain: 6, scale: 9 } as const;

/** Character mesh worn by the hub roles. */
export const ROLE_MESH: Partial<Record<Role, CharacterId>> = {
  player: 'auditor',
  merchant: 'merchant',
  gaffer: 'gaffer',
  supervisor: 'supervisor',
  actor: 'actor',
};
