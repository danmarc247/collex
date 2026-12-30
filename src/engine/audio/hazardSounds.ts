/**
 * Floor vents, heat and relic effects. Pure data, merged into `SOUNDS`. The vent warning is as clear as
 * the ring on the floor, so a player who looks elsewhere still hears it coming.
 */
import { bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

const FLOOR = { pitchVar: 0.04, reverb: 0.2, delay: 0, maxPerFrame: 2, minGapTicks: 8 } as const;

export const HAZARD_SOUNDS: Record<string, SectorSoundDef> = {
  // Pressure builds behind the grate: a hiss that rises.
  vent_warning: {
    layers: [
      n('pink', 0.55, bp(1500, 1.4), { attack: 0.3, tremolo: 14, gain: 0.55 }),
      z({ freq: 95, attack: 0.2, sustain: 0.1, release: 0.15, shape: 0, slide: 0.7, volume: 0.45 }),
    ],
    gain: 0.5,
    ...FLOOR,
  },
  // Steam bursts out.
  vent_burst: {
    layers: [
      z({ freq: 62, attack: 0.002, sustain: 0.05, release: 0.25, shape: 0, slide: -0.4, volume: 0.9 }),
      n('white', 0.7, hp(1700), { attack: 0.004, gain: 0.55 }),
    ],
    gain: 0.65,
    ...FLOOR,
  },
  // Magnetic floor surge.
  floor_surge: {
    layers: [
      z({ freq: 54, attack: 0.05, sustain: 0.15, release: 0.35, shape: 1, slide: 0.25, volume: 0.6 }),
      n('brown', 0.5, lp(420), { attack: 0.06, tremolo: 9, gain: 0.6 }),
    ],
    gain: 0.45,
    ...FLOOR,
    minGapTicks: 60,
  },
  // The mains hum sags while the lamps around the circle light up.
  power_sag: {
    layers: [
      z({ freq: 110, attack: 0.04, sustain: 0.4, release: 0.3, shape: 1, slide: -0.5, volume: 0.5 }),
      n('pink', 0.6, bp(900, 2), { attack: 0.1, tremolo: 7, gain: 0.4 }),
    ],
    gain: 0.45,
    ...FLOOR,
  },
  // The breaker snaps back.
  power_back: {
    layers: [
      n('white', 0.05, hp(2400), { attack: 0.001, gain: 0.6 }),
      z({ freq: 72, attack: 0.002, sustain: 0.06, release: 0.3, shape: 1, slide: -0.3, volume: 0.8 }),
    ],
    gain: 0.55,
    ...FLOOR,
  },
  // Two soft tones that rise: the rig is getting too hot. Lower and slower than the alarm.
  heat_warning: {
    layers: [
      z({ freq: 330, attack: 0.02, sustain: 0.08, release: 0.14, shape: 0, volume: 0.5 }),
      z({ freq: 440, attack: 0.02, sustain: 0.1, release: 0.22, shape: 0, volume: 0.5 }, 0.24),
    ],
    gain: 0.4,
    ...FLOOR,
    maxPerFrame: 1,
    minGapTicks: 240,
  },
  heat_alarm: {
    layers: [
      z({ freq: 620, attack: 0.004, sustain: 0.05, release: 0.05, shape: 1, volume: 0.4 }),
      z({ freq: 620, attack: 0.004, sustain: 0.05, release: 0.08, shape: 1, volume: 0.4 }, 0.16),
    ],
    gain: 0.35,
    ...FLOOR,
    minGapTicks: 90,
  },
  heat_shield_hit: {
    layers: [n('pink', 0.18, bp(2400, 2), { attack: 0.002, gain: 0.5 })],
    gain: 0.3,
    ...FLOOR,
    minGapTicks: 20,
  },
  heat_shield_end: {
    layers: [
      z({ freq: 340, attack: 0.004, sustain: 0.06, release: 0.22, shape: 1, slide: -1.4, volume: 0.6 }),
    ],
    gain: 0.4,
    ...FLOOR,
  },
  // Glass cracks, then a cold hiss that falls: the vial has cooled the rig.
  coolant_vial: {
    layers: [
      n('white', 0.04, hp(3200), { attack: 0.001, gain: 0.6 }),
      n('pink', 0.6, bp(2600, 1.2), { attack: 0.03, gain: 0.5 }),
      z({ freq: 520, attack: 0.02, sustain: 0.05, release: 0.3, shape: 0, slide: -0.9, volume: 0.35 }, 0.03),
    ],
    gain: 0.42,
    ...FLOOR,
  },
  // Two metal clips snap shut.
  cleats_clip: {
    layers: [
      z({ freq: 240, attack: 0.001, sustain: 0.01, release: 0.05, shape: 1, volume: 0.6 }),
      z({ freq: 310, attack: 0.001, sustain: 0.01, release: 0.06, shape: 1, volume: 0.6 }, 0.11),
    ],
    gain: 0.4,
    ...FLOOR,
  },
  // The clips let go: one lower, looser click.
  cleats_gone: {
    layers: [
      z({ freq: 170, attack: 0.002, sustain: 0.02, release: 0.12, shape: 1, slide: -0.8, volume: 0.5 }),
    ],
    gain: 0.34,
    ...FLOOR,
  },
  // A dry contact with a short glassy tail: the relic acted.
  relic_effect: {
    layers: [
      n('white', 0.03, hp(2200), { attack: 0.001, gain: 0.5 }),
      z({ freq: 740, attack: 0.002, sustain: 0.02, release: 0.16, shape: 0, slide: 0.8, volume: 0.5 }, 0.01),
    ],
    gain: 0.32,
    ...FLOOR,
    maxPerFrame: 1,
    minGapTicks: 10,
  },
};

export const HAZARD_EVENT_SOUNDS: Record<string, string> = {
  'hazard:vent_telegraph': 'vent_warning',
  'hazard:vent_erupt': 'vent_burst',
  'hazard:ferro_surge': 'floor_surge',
  'hazard:power_warning': 'power_sag',
  'hazard:power_surge': 'power_back',
  'hazard:thermal_warning': 'heat_warning',
  'hazard:thermal_overheat': 'heat_alarm',
  'hazard:heat_shield_absorb': 'heat_shield_hit',
  'hazard:heat_shield_expired': 'heat_shield_end',
  'hazard:coolant_used': 'coolant_vial',
  'hazard:cleats_on': 'cleats_clip',
  'hazard:cleats_off': 'cleats_gone',
  relic: 'relic_effect',
  // The later Outposts sound like the first one.
  'outpost_service:buy': 'vendor_buy',
  'outpost_service:restock': 'vendor_buy',
  'outpost_service:restock_tier': 'vendor_reroll',
  'outpost_service:heat_shield': 'vendor_buy',
  'outpost_service:craft': 'vendor_calibrate',
  'outpost_service:calibrate': 'vendor_calibrate',
  'outpost_service:repair': 'vendor_calibrate',
  'outpost_service:denied': 'vendor_denied',
  outpost_repair: 'vendor_calibrate',
};
