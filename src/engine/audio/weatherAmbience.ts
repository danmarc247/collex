/**
 * Sound of the air of a Zone, from the same table as the picture (`ZONE_WEATHER`): rain is heard only where it
 * falls, and steam, sparks and short circuits have one faint, distant layer each. Not music.
 */
import { ZONE_WEATHER, type ZoneWeather } from '../../shared/zoneWeather.data';
import type { GrainDef, LayerDef } from './layerTypes';

const WEATHER: Readonly<Record<string, ZoneWeather>> = ZONE_WEATHER;

/** False for a place without rain. Without a place the room type alone decides, as before. */
export function hearsRain(place: string | undefined): boolean {
  const kind = place === undefined ? undefined : WEATHER[place];
  return kind === undefined || kind === 'rain';
}

const layer = (
  kind: ZoneWeather,
  id: string,
  gain: number,
  grain: GrainDef,
  timing: { interval: [number, number]; burst?: [number, number]; gap?: [number, number]; level: number },
): LayerDef => ({
  id,
  tags: ['air', kind],
  zones: {},
  places: Object.fromEntries(
    Object.entries(WEATHER)
      .filter(([, k]) => k === kind)
      .map(([place]) => [place, gain]),
  ),
  recipe: { kind: 'grains', grain, spread: 0.8, ...timing },
  // Far away and out of sight. What is seen has a sound of its own, in step with the picture (`faultSounds.ts`).
  reverb: 0.8,
  delay: 0.1,
});

export const AIR_LAYERS: readonly LayerDef[] = [
  layer(
    'steam',
    'leak_hiss',
    0.16,
    {
      dur: 2.4,
      attack: 0.3,
      release: 1.6,
      noise: { color: 'white', filter: { type: 'highpass', freq: 2100, q: 0.6 }, sweep: 0.7 },
    },
    { interval: [4, 11], level: 0.2 },
  ),
  layer(
    'sparks',
    'loose_contact',
    0.16,
    {
      dur: 0.04,
      attack: 0.001,
      release: 0.036,
      noise: { color: 'white', filter: { type: 'highpass', freq: 3600 } },
      pitch: [0.8, 1.3],
    },
    { interval: [3, 7], burst: [3, 9], gap: [0.02, 0.09], level: 0.16 },
  ),
  layer(
    'arcs',
    'short_circuit',
    0.16,
    {
      dur: 0.3,
      attack: 0.002,
      release: 0.26,
      tone: { wave: 'sawtooth', freq: 100, detune: 14, level: 0.5 },
      noise: { color: 'white', filter: { type: 'bandpass', freq: 2800, q: 1.2 }, sweep: 0.5 },
    },
    { interval: [2.4, 8], level: 0.16 },
  ),
];
