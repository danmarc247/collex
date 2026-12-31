/** Builds what is in the air of a Zone from `ZONE_WEATHER`: rain with its rings, or one of the alternatives. */
import type * as THREE from 'three/webgpu';
import type { Quality } from '../../../../engine/quality';
import { ZONE_WEATHER, type ZoneWeather } from '../../../../shared/zoneWeather.data';
import type { Level } from '../../../../sim/level';
import { type AirPart, NO_AIR } from '../air/shafts';
import { createSteam, steamCells } from '../air/steam';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import type { TilesetId } from '../tilesets';
import { TIER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { createArcs } from './arcs';
import { createChasms } from './chasms';
import { type FaultPlace, faultPlaces } from './faultPlaces';
import { createFaultSounds, createShaftSounds, type FaultSounds } from './faultSounds';
import { sparkThrows } from './faults';
import { createLeaks } from './leaks';
import { createRain, type WeatherPart } from './rain';
import { createSparks } from './sparks';
import { createSplashes } from './splashes';

/** How much denser steam is where it stands in for rain. */
const STEAM_ZONE = 2.4;

export interface ZoneAir {
  readonly weather: readonly WeatherPart[];
  readonly steam: AirPart;
  /** What of it is heard. Rain can carry the hiss of a broken pipe. */
  readonly sounds?: FaultSounds;
}

/** Vents and broken pipes that steam. A steam Zone has twice the vents, and every broken pipe leaks. */
export function steamPlan<T>(kind: ZoneWeather, vents: number, places: readonly T[]) {
  if (kind === 'still') return { vents: 0, outlets: [] };
  if (kind === 'steam') return { vents: vents * 2, outlets: places };
  return { vents, outlets: places.filter((_, i) => i % 3 === 0) };
}

export function createZoneWeather(
  tileset: TilesetId,
  level: Level,
  mask: THREE.DataTexture,
  u: LevelUniforms,
  quality: Quality,
  places: readonly FaultPlace[],
): ZoneAir {
  const kind = ZONE_WEATHER[tileset];
  const tier = TIER[quality.tier];
  const color = ZONE_PALETTES[tileset].light;
  const weather: WeatherPart[] = [];
  if (kind === 'rain' && quality.rainStreaks > 0) {
    weather.push(createRain(quality.rainStreaks, u, level.seed));
    if (tier.splashes > 0) weather.push(createSplashes(tier.splashes, level, mask, u, level.seed));
  }
  // The minimal tier has no air effects at all.
  const on = tier.steamVents > 0 && places.length > 0;
  if (on && kind === 'arcs') weather.push(createArcs(places, u, color));
  if (on && kind === 'sparks') weather.push(createSparks(places, u, color, level.seed));
  const plan = steamPlan(
    kind,
    tier.steamVents,
    places.flatMap((p) => (p.pipe ? [p.pipe] : [])),
  );
  const vents = steamCells(level, plan.vents, plan.outlets);
  const steam = vents.length > 0 ? createSteam(vents, u, kind === 'steam' ? STEAM_ZONE : 1) : NO_AIR;
  if (!on || (kind !== 'arcs' && kind !== 'sparks' && kind !== 'steam')) {
    if (on && kind === 'rain' && plan.outlets.length)
      return { weather, steam, sounds: createFaultSounds({ kind: 'steam', places, owns: [], vents }) };
    return { weather, steam };
  }
  const owns = sparkThrows(places.length, level.seed).map((s) => s.own);
  return { weather, steam, sounds: createFaultSounds({ kind, places, owns, vents }) };
}

/** The same for a built level: `sites` are its damaged pipes, its flickering lamps are added. */
export const createLevelWeather = (
  tileset: TilesetId,
  level: Level,
  mask: THREE.DataTexture,
  u: LevelUniforms,
  quality: Quality,
  sites: Parameters<typeof faultPlaces>[1],
): ZoneAir => {
  const places = faultPlaces(level.lights, sites);
  const air = createZoneWeather(tileset, level, mask, u, quality, places);
  if (!TIER[quality.tier].detail || level.theme === 'hub') return air;
  const weather = [...air.weather];
  const drips =
    tileset === 'subdeck_media' ||
    tileset === 'cyanotype_vault' ||
    tileset === 'amber_dew' ||
    tileset === 'frost_monolith'
      ? createLeaks(places, u)
      : null;
  const shaft = createChasms(tileset, level, sites, u);
  if (drips) weather.push(drips);
  if (!shaft) return { ...air, weather };
  weather.push(shaft);
  const below = createShaftSounds(shaft.hot, shaft.mouths);
  return {
    ...air,
    weather,
    sounds(clocks, hero, out) {
      air.sounds?.(clocks, hero, out);
      below(clocks, hero, out);
    },
  };
};
