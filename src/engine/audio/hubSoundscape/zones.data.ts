/** The five acoustic zones of Outpost-04: where they are and how they sound. */

/** The 5 Outpost-04 (`projection_sanctuary`) acoustic zones. */
export const HUB_ZONE_IDS = [
  'rotunda_hum',
  'skylight_rain',
  'conduit_water',
  'gaffer_buzz',
  'gate_resonance',
] as const;

export type HubZoneId = (typeof HUB_ZONE_IDS)[number];

export type HubZoneWeights = Record<HubZoneId, number>;

export interface HubAcousticZoneSpec {
  readonly id: HubZoneId;
  /** World-space anchor X in Outpost-04 (`projection_sanctuary`, 48x36). */
  readonly x: number;
  /** World-space anchor Z in Outpost-04 (`projection_sanctuary`, 48x36). */
  readonly z: number;
  /** Radius inside which the zone reaches full raw presence. */
  readonly coreRadius: number;
  /** Distance at which the zone smoothly attenuates to 0. */
  readonly maxRadius: number;
  /** Shared reverb send level (0..1). */
  readonly reverbSend: number;
  /** Shared delay send level (0..1). */
  readonly delaySend: number;
  /** Dominant emitter recipe kind (no musical notes/chords). */
  readonly kind: 'hum' | 'rain' | 'water' | 'buzz' | 'resonance';
  /** Base frequencies (Hz) for tonal/resonant components, if any. */
  readonly freqs: readonly number[];
  /** Filter center frequency (Hz) for noise-bed components. */
  readonly filterFreq: number;
  /** Filter Q for noise-bed components. */
  readonly filterQ: number;
}

/**
 * Spatial acoustic anchors aligned with `PROJECTION_SANCTUARY` (`src/sim/level/hubs/projection_sanctuary.ts`):
 * - `rotunda_hum`: Central rotunda generator / projection ring (`@` at 23.5, 17.5)
 * - `skylight_rain`: Northern atrium skylight above vending concourse (23.5, 5.5)
 * - `conduit_water`: Flooded cyan conduit channel west of rotunda (10.5, 17.5)
 * - `gaffer_buzz`: Gaffer bench & optics cart in south arm (`2` at 23.5, 32.5)
 * - `gate_resonance`: Eastern Warp Gate causeway (`7` at 44.5, 17.5)
 */
export const HUB_ACOUSTIC_ZONES: Readonly<Record<HubZoneId, HubAcousticZoneSpec>> = {
  rotunda_hum: {
    id: 'rotunda_hum',
    x: 23.5,
    z: 17.5,
    coreRadius: 1.5,
    maxRadius: 16,
    reverbSend: 0.35,
    delaySend: 0.1,
    kind: 'hum',
    freqs: [55, 110],
    filterFreq: 160,
    filterQ: 0.9,
  },
  skylight_rain: {
    id: 'skylight_rain',
    x: 23.5,
    z: 5.5,
    coreRadius: 2.0,
    maxRadius: 11.5,
    reverbSend: 0.72,
    delaySend: 0.18,
    kind: 'rain',
    freqs: [],
    filterFreq: 2100,
    filterQ: 0.75,
  },
  conduit_water: {
    id: 'conduit_water',
    x: 10.5,
    z: 17.5,
    coreRadius: 2.0,
    maxRadius: 11,
    reverbSend: 0.55,
    delaySend: 0.32,
    kind: 'water',
    freqs: [],
    filterFreq: 1150,
    filterQ: 1.4,
  },
  gaffer_buzz: {
    id: 'gaffer_buzz',
    x: 23.5,
    z: 32.5,
    coreRadius: 2.0,
    maxRadius: 11.5,
    reverbSend: 0.25,
    delaySend: 0.12,
    kind: 'buzz',
    freqs: [60, 180],
    filterFreq: 680,
    filterQ: 1.8,
  },
  gate_resonance: {
    id: 'gate_resonance',
    x: 44.5,
    z: 17.5,
    coreRadius: 2.5,
    maxRadius: 16,
    reverbSend: 0.65,
    delaySend: 0.45,
    kind: 'resonance',
    freqs: [42, 84],
    filterFreq: 210,
    filterQ: 1.2,
  },
};
