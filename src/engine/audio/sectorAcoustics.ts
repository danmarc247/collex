import type { SoundDef } from './sounds';
import { type BuildSamples, renderSound } from './synth';

/** Original material responses. Each tap is [onset ms, frequency Hz, decay ms, strength,
 * end/start frequency, noise share]. Irregular offsets keep echoes separate from musical time. */
type Tap = readonly [number, number, number, number, number, number];
export const profiles: Readonly<Record<string, readonly Tap[]>> = {
  // I. Projector pawl, gutter splash, hollow conduit and a submerged vault.
  projection_sanctuary: [
    [13, 420, 39, 0.7, 0.82, 0.4],
    [48, 790, 24, 0.35, 0.95, 0.6],
  ],
  corroded_noir: [
    [9, 235, 88, 0.8, 0.58, 0.66],
    [57, 860, 54, 0.36, 1.6, 0.24],
  ],
  subdeck_media: [
    [16, 147, 172, 0.82, 0.93, 0.12],
    [43, 467, 74, 0.45, 0.79, 0.38],
  ],
  cyanotype_vault: [
    [24, 354, 126, 0.64, 1.48, 0.14],
    [87, 623, 112, 0.42, 0.67, 0.26],
  ],
  // II. A piston returns behind the impact. Each machine has a different travel time.
  hub_foundry: [
    [8, 116, 203, 0.88, 0.68, 0.2],
    [55, 391, 84, 0.58, 0.95, 0.45],
    [127, 92, 98, 0.52, 0.76, 0.35],
  ],
  sodium_lightbox: [
    [7, 998, 56, 0.56, 0.52, 0.58],
    [33, 207, 156, 0.72, 0.98, 0.12],
    [106, 618, 67, 0.4, 0.94, 0.33],
  ],
  ferrofluid_forge: [
    [13, 86, 261, 0.91, 0.64, 0.12],
    [39, 243, 179, 0.59, 1.42, 0.09],
    [147, 516, 92, 0.42, 0.78, 0.34],
  ],
  amber_dew: [
    [21, 185, 173, 0.76, 1.54, 0.18],
    [92, 488, 93, 0.49, 0.61, 0.09],
    [181, 309, 122, 0.35, 1.65, 0.16],
  ],
  // III. Inharmonic glass modes scatter into the gallery.
  hub_gallery: [
    [14, 572, 230, 0.65, 1.01, 0.04],
    [21, 1497, 183, 0.33, 0.98, 0.06],
    [107, 813, 203, 0.39, 1.05, 0.05],
  ],
  bloom_gallery: [
    [12, 332, 205, 0.68, 1.17, 0.09],
    [51, 961, 244, 0.4, 1.03, 0.05],
    [136, 1671, 161, 0.28, 0.97, 0.08],
  ],
  triptych_monolith: [
    [15, 179, 311, 0.75, 0.96, 0.08],
    [76, 527, 226, 0.5, 1.01, 0.04],
    [173, 1241, 265, 0.32, 0.99, 0.03],
  ],
  polarized_prism: [
    [9, 1502, 112, 0.42, 0.96, 0.05],
    [31, 2168, 94, 0.22, 1.02, 0.08],
    [67, 707, 272, 0.54, 1.03, 0.04],
    [133, 1073, 136, 0.31, 0.98, 0.04],
  ],
  // IV. Negative space. Short, dry ruptures with a much later answer.
  hub_bleach: [
    [8, 1332, 37, 0.58, 0.62, 0.86],
    [34, 517, 53, 0.42, 1.3, 0.73],
    [169, 322, 62, 0.32, 0.82, 0.6],
  ],
  white_void: [
    [6, 283, 45, 0.64, 0.5, 0.3],
    [247, 123, 128, 0.48, 0.76, 0.06],
  ],
  schematic_vellum: [
    [10, 872, 56, 0.6, 1.59, 0.77],
    [58, 1375, 31, 0.38, 0.68, 0.86],
    [85, 486, 38, 0.51, 1.32, 0.68],
    [203, 904, 47, 0.3, 0.76, 0.82],
  ],
  frost_monolith: [
    [7, 1754, 79, 0.46, 0.39, 0.2],
    [23, 761, 83, 0.52, 0.54, 0.24],
    [69, 1254, 107, 0.36, 0.83, 0.09],
    [241, 296, 195, 0.48, 0.64, 0.13],
  ],
  // V. Broken transmissions. The room returns clipped fragments of the original attack.
  hub_collapse: [
    [17, 318, 82, 0.6, 0.81, 0.2],
    [73, 718, 56, 0.45, 1.3, 0.4],
    [121, 192, 156, 0.56, 0.62, 0.21],
    [224, 636, 61, 0.38, 0.7, 0.32],
  ],
  splintered_web: [
    [8, 853, 43, 0.48, 1.79, 0.29],
    [28, 1321, 54, 0.4, 0.73, 0.11],
    [94, 287, 282, 0.63, 0.49, 0.06],
    [173, 597, 91, 0.38, 0.76, 0.17],
    [247, 194, 163, 0.38, 0.65, 0.07],
  ],
  astrolabe_abyss: [
    [12, 121, 374, 0.78, 0.65, 0.08],
    [64, 476, 126, 0.47, 0.86, 0.27],
    [151, 213, 266, 0.46, 1.16, 0.06],
    [283, 792, 148, 0.3, 0.97, 0.13],
  ],
  synaptic_cortex: [
    [8, 1184, 37, 0.41, 0.69, 0.19],
    [39, 635, 65, 0.51, 1.73, 0.14],
    [57, 1653, 47, 0.29, 0.46, 0.25],
    [112, 347, 221, 0.61, 0.67, 0.07],
    [196, 733, 66, 0.31, 1.37, 0.18],
    [238, 1438, 37, 0.23, 0.68, 0.27],
  ],
  // The finale returns to the first gutter drop, heard close up with no digital reflections.
  wet_room_finale: [
    [19, 235, 162, 0.71, 0.58, 0.23],
    [158, 860, 116, 0.38, 1.6, 0.06],
  ],
};

type Material = 'water' | 'iron' | 'glass' | 'ice' | 'signal' | 'room';
const materials: Readonly<Record<string, Material>> = {
  projection_sanctuary: 'water',
  corroded_noir: 'water',
  subdeck_media: 'water',
  cyanotype_vault: 'water',
  hub_foundry: 'iron',
  sodium_lightbox: 'iron',
  ferrofluid_forge: 'iron',
  amber_dew: 'iron',
  hub_gallery: 'glass',
  bloom_gallery: 'glass',
  triptych_monolith: 'glass',
  polarized_prism: 'glass',
  hub_bleach: 'ice',
  white_void: 'ice',
  schematic_vellum: 'ice',
  frost_monolith: 'ice',
  hub_collapse: 'signal',
  splintered_web: 'signal',
  astrolabe_abyss: 'signal',
  synaptic_cortex: 'signal',
  wet_room_finale: 'room',
};

function action(name: string) {
  if (name.startsWith('step_')) return [0.17, 0.52, 1.14] as const;
  if (name.startsWith('pickup_') || name.startsWith('drop_')) return [0.19, 0.7, 1.39] as const;
  if (name.startsWith('swing') || name === 'dodge') return [0.22, 0.88, 0.84] as const;
  if (
    name.startsWith('shot') ||
    name === 'hit' ||
    name === 'hit_crit' ||
    name === 'stagger' ||
    /^hit_(armour|shield|flesh)_/.test(name) ||
    name === 'explosion'
  )
    return [0.24, 0.76, 0.71] as const;
  if (name.startsWith('propBreak_') || name.startsWith('furniture_break_') || name === 'splat')
    return [0.21, 0.86, 0.92] as const;
  if (name === 'exitOpen' || name === 'level') return [0.32, 1.35, 1] as const;
  return undefined;
}

/** Only rewarm cues whose timbre changes. Buffers for warning and enemy identities survive travel. */
export function travelBuffers(cache: Map<string, AudioBuffer>, queue: string[]) {
  for (const name of cache.keys())
    if (action(name)) {
      cache.delete(name);
      if (!queue.includes(name)) queue.push(name);
    }
}

export function respond(dry: Float32Array, rate: number, name: string, place?: string): Float32Array {
  const shape = action(name);
  if (!shape || !place || !Object.hasOwn(profiles, place)) return dry;
  const taps = profiles[place];
  if (!taps) return dry;
  const [gain, time, pitch] = shape;
  const material = materials[place];
  if (!material) return dry;
  const ms = (rate * time) / 1000;
  const stretch = material === 'glass' ? 1.67 : material === 'ice' ? 0.42 : material === 'signal' ? 1.17 : 1;
  const spacing = material === 'signal' ? 1.42 : material === 'water' ? 1.27 : 1;
  const out = new Float32Array(
    Math.max(dry.length, ...taps.map(([start, , dur]) => Math.ceil((start * spacing + dur * stretch) * ms))),
  );
  out.set(dry);
  let seed = 173;
  for (const [index, [start, hz, duration, strength, glide, noise]] of taps.entries()) {
    const at = Math.floor(start * spacing * ms);
    const len = Math.floor(duration * stretch * ms);
    const amplitude = gain * strength * (material === 'room' ? 1.65 : 2.55);
    const stride = 3 + index * 2;
    const excerpt = Math.min(dry.length - 1, Math.floor(rate * (0.047 + index * 0.014)));
    let phase = 0,
      air = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const t = i / rate;
      const onset = Math.min(1, t / 0.001);
      const decay = (1 - u) ** 2;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      air += 0.39 * (white - air);
      phase += (2 * Math.PI * hz * pitch * (1 + (glide - 1) * u)) / rate;
      let signal: number;
      switch (material) {
        case 'water':
        case 'room': {
          // A rising trapped bubble and a soft splash. The final room leaves only the bubble.
          const drop = Math.sin(phase * (1 + 0.52 * u)) * Math.min(1, t / 0.007);
          signal = drop * (1 - noise * 0.52) + air * noise * (material === 'room' ? 0.45 : 1.9);
          break;
        }
        case 'iron': {
          // A heavy ram, two loose plates and a short pneumatic release.
          const ram = Math.sin(phase) + 0.42 * Math.sin(phase * 2.71) + 0.23 * Math.sin(phase * 4.18);
          signal = 0.78 * Math.tanh(1.7 * ram) + air * (noise + 1.6 * u);
          break;
        }
        case 'glass': {
          // Near-coincident modes beat against a thinner, inharmonic rim.
          signal =
            (0.57 * Math.sin(phase) +
              0.34 * Math.sin(phase + 2 * Math.PI * 6.7 * t) +
              0.21 * Math.sin(phase * 1.72)) *
            (1 + u);
          break;
        }
        case 'ice': {
          // Detached high-frequency snaps. Silence separates the first fissure and its reply.
          signal = (white - air) * 1.32 + Math.sin(phase * 1.85) * (0.8 - noise * 0.5);
          break;
        }
        case 'signal': {
          // Alternate reverse and forward fragments with sample holds and a broken carrier.
          const offset = Math.floor(i / stride) * stride;
          const sample = dry[index % 2 === 0 ? excerpt - offset : offset] ?? 0;
          const gate = (t * (27 + index * 7)) % 1 < 0.63 ? 1 : 0.13;
          signal = gate * (Math.tanh(sample * 2.6) + 0.52 * Math.sin(phase + 2.3 * Math.sin(phase * 0.47)));
          break;
        }
      }
      out[at + i] = (out[at + i] ?? 0) + signal * onset * decay * amplitude;
    }
  }
  let peak = 1;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  if (peak > 1) for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) / peak;
  return out;
}

function hashName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function renderPlaceSound(
  def: SoundDef,
  rate: number,
  name: string,
  build: BuildSamples | undefined,
  place: string | undefined,
) {
  // The comparison aliases must reproduce the same noise seed as their in-game fallbacks.
  if (name === 'swing_floodlight' || name === 'swing_megaphone') name = 'swing_proptool';
  if (/^hit_(armour|shield|flesh)_/.test(name)) name = name.endsWith('_crit') ? 'hit_crit' : 'hit';
  if (name === 'stagger') name = 'hit';
  return respond(renderSound(def, rate, hashName(name), build), rate, name, place);
}
