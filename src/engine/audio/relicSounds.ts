/**
 * The relics that trade one thing for another. Pure data, merged into `SOUNDS`. They sit under the shots
 * and blows that set them off, and a burst of them is one sound.
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const RELIC = { pitchVar: 0.03, reverb: 0.18, delay: 0, maxPerFrame: 1, minGapTicks: 10 } as const;

export const RELIC_SOUNDS: Record<string, SectorSoundDef> = {
  // A carrier tone that turns round: down, then up again.
  relic_dead_channel: {
    layers: [
      z({ freq: 620, attack: 0.004, sustain: 0.02, release: 0.06, shape: 0, slide: -3, volume: 0.45 }),
      z({ freq: 380, attack: 0.01, sustain: 0.03, release: 0.08, shape: 0, slide: 3, volume: 0.45 }, 0.08),
      n('pink', 0.12, bp(2600, 3), { attack: 0.02, gain: 0.25 }),
    ],
    gain: 0.35,
    ...RELIC,
  },
  // Cloth pulled off something damp.
  relic_borrowed_skin: {
    layers: [
      n('pink', 0.3, bp(700, 1.2), { attack: 0.05, tremolo: 24, gain: 0.7 }),
      n('brown', 0.22, lp(380), { attack: 0.01, at: 0.1, gain: 0.7 }),
    ],
    gain: 0.55,
    ...RELIC,
  },
  // The room breathes in and shuts.
  relic_negative_space: {
    layers: [
      n('white', 0.32, bp(480, 1.1), { attack: 0.28, gain: 0.6 }),
      z({ freq: 58, attack: 0.002, sustain: 0.05, release: 0.2, shape: 0, slide: -0.3, volume: 0.9 }, 0.3),
    ],
    gain: 0.6,
    ...RELIC,
  },
  // The same bang again, heard through a wall, with a tape click before it.
  relic_fault_memory: {
    layers: [
      n('white', 0.02, hp(3200), { attack: 0.001, gain: 0.5 }),
      z({ freq: 82, attack: 0.003, sustain: 0.05, release: 0.24, shape: 1, slide: -0.5, volume: 0.8 }, 0.04),
      n('brown', 0.35, lp(520), { attack: 0.004, at: 0.04, gain: 0.6 }),
    ],
    gain: 0.5,
    ...RELIC,
  },
};

export const RELIC_EVENT_SOUNDS: Readonly<Record<string, string>> = {
  'relic:dead_channel': 'relic_dead_channel',
  'relic:borrowed_skin': 'relic_borrowed_skin',
  'relic:negative_space': 'relic_negative_space',
  'relic:fault_memory': 'relic_fault_memory',
};
