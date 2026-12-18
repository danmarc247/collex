/**
 * Colour discipline for level lights: one dominant light colour per room, at most one accent.
 *
 * The generator scatters lights of every hue; the view re-grades them without touching the
 * simulation. Steps:
 *  1. Quantize every light to a palette family (sodium, cyan, magenta, crimson, ultraviolet,
 *     fluoro). Ochre and fire count as sodium; desaturated whites are failing fluoro tubes.
 *  2. Assign each light to a room (the room containing it, else the nearest room edge).
 *  3. Score families per room by intensity x radius, biased by the theme and damped for the
 *     rare colours (crimson, ultraviolet). The best family is the key; the best neon family
 *     other than the key is the accent.
 *  4. Re-tint: lights whose family is the key or accent keep it; neon kinds (signs, screens)
 *     fall back to the accent, everything else to the key. Emergency lamps stay crimson but dim.
 * Output colours are the palette swatches themselves, so every light sits on the palette.
 * Pure function of the level: deterministic and testable.
 */
import type { Level, LevelLight } from '../../../../sim/level/schema';
import { LIGHT_GRADE } from '../tuning';

export type Family = keyof typeof LIGHT_GRADE.swatch;

export const FAMILIES: readonly Family[] = ['sodium', 'cyan', 'magenta', 'crimson', 'ultraviolet', 'fluoro'];
const NEON: ReadonlySet<Family> = new Set(['cyan', 'magenta', 'ultraviolet', 'crimson']);
const NEON_KINDS: ReadonlySet<LevelLight['kind']> = new Set(['sign', 'crt']);

function rgb(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/** Hue in degrees and saturation (HSV) of an sRGB hex colour. */
function hueSat(hex: number): { h: number; s: number } {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const s = max <= 0 ? 0 : d / max;
  let h = 0;
  if (d > 1e-6) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s };
}

/** Palette family of a light colour. */
export function familyOf(hex: number): Family {
  const { h, s } = hueSat(hex);
  if (s < 0.3) return 'fluoro';
  let best: Family = 'sodium';
  let bestD = Number.POSITIVE_INFINITY;
  for (const f of FAMILIES) {
    if (f === 'fluoro') continue;
    const ref = hueSat(LIGHT_GRADE.swatch[f]).h;
    const d = Math.min(Math.abs(h - ref), 360 - Math.abs(h - ref));
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** Index of the room a point belongs to (containing room, else nearest by edge distance). */
function roomOf(level: Level, x: number, z: number): number {
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < level.rooms.length; i++) {
    const r = level.rooms[i];
    if (!r) continue;
    const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
    const dz = Math.max(r.y - z, 0, z - (r.y + r.h));
    const d = dx * dx + dz * dz;
    // Prefer the smaller room when a point lies inside several (nested anchors).
    const tie =
      d === 0 && bestD === 0 && r.w * r.h < (level.rooms[best]?.w ?? 0) * (level.rooms[best]?.h ?? 0);
    if (d < bestD || tie) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export interface GradedLights {
  /** Level lights with colours (and emergency intensities) re-graded. Same order as level.lights. */
  lights: LevelLight[];
  /** Key family per light's room, for effects that want the room mood. */
  key: Family[];
}

/** Re-grades every light of the level. Never mutates the level. */
export function gradeLights(level: Level): GradedLights {
  const n = level.lights.length;
  const fam: Family[] = level.lights.map((l) => (l.kind === 'barrel_fire' ? 'sodium' : familyOf(l.color)));
  const room = level.lights.map((l) => roomOf(level, l.x, l.z));
  const bias = LIGHT_GRADE.themeBias[level.theme] ?? {};

  // Room scores.
  const scores = new Map<number, Map<Family, number>>();
  for (let i = 0; i < n; i++) {
    const l = level.lights[i];
    const f = fam[i];
    if (!l || !f) continue;
    if (l.kind === 'emergency') continue; // emergency lamps never set the mood
    const r = room[i] ?? -1;
    let m = scores.get(r);
    if (!m) {
      m = new Map();
      scores.set(r, m);
    }
    const w = l.intensity * l.radius * (LIGHT_GRADE.familyWeight[f] ?? 1) * (bias[f] ?? 1);
    m.set(f, (m.get(f) ?? 0) + w);
  }
  const keyOf = new Map<number, { key: Family; accent: Family | null }>();
  const themeKey = (LIGHT_GRADE.themeKey[level.theme] ?? 'sodium') as Family;
  for (const [r, m] of scores) {
    const ranked = [...m.entries()].sort(
      (a, b) => b[1] - a[1] || FAMILIES.indexOf(a[0]) - FAMILIES.indexOf(b[0]),
    );
    let key = ranked[0]?.[0] ?? themeKey;
    // A rare colour may only lead a room by a clear margin.
    if ((key === 'crimson' || key === 'ultraviolet') && ranked.length > 1) {
      const second = ranked[1];
      if (second && second[1] * LIGHT_GRADE.rareMargin > (ranked[0]?.[1] ?? 0)) key = second[0];
    }
    const accent = ranked.map((e) => e[0]).find((f) => f !== key && NEON.has(f)) ?? null;
    keyOf.set(r, { key, accent });
  }

  const lights: LevelLight[] = [];
  const keys: Family[] = [];
  for (let i = 0; i < n; i++) {
    const l = level.lights[i];
    if (!l) continue;
    const f = fam[i] ?? 'sodium';
    const k = keyOf.get(room[i] ?? -1) ?? { key: themeKey, accent: null };
    let out: Family;
    let intensity = l.intensity;
    if (l.kind === 'emergency') {
      out = 'crimson';
      intensity *= LIGHT_GRADE.emergencyDim;
    } else if (l.kind === 'barrel_fire') {
      out = 'sodium';
    } else if (f === k.key || f === k.accent) {
      out = f;
    } else if (NEON_KINDS.has(l.kind)) {
      out = k.accent ?? (NEON.has(k.key) ? k.key : 'cyan');
    } else {
      out = k.key;
    }
    if (out === 'fluoro') intensity *= LIGHT_GRADE.fluoroDim;
    const hex = l.kind === 'barrel_fire' ? LIGHT_GRADE.fire : LIGHT_GRADE.swatch[out];
    lights.push({ ...l, color: hex, intensity });
    keys.push(k.key);
  }
  return { lights, key: keys };
}
