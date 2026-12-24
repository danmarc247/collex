import type { SectorTheme } from '../../../shared/worldVocab';
import type { Rng } from '../../core';
import type { SpeciesSpec, TilesetEcology } from '../../enemies';
import {
  DENSITY_BASE,
  ELITE_EVERY_BASE,
  ELITE_EVERY_MIN,
  type PackRole,
  ROOM_TEMPLATE_WEIGHTS,
  SWARM_CAP_BASE,
  SWARM_CAP_MAX,
  SWARM_CAP_PER_STEP,
  type TemplateId,
  THEME_STEP,
} from '../placementTuning';

import { C_PACK_RADIUS_LARGE, C_PACK_RADIUS_SMALL, C_PROGRESS_BANDS, C_ROOM_SLOTS } from './constants';

// ---------------------------------------------------------------- curve helpers

/** Density step of a theme. */
export function densityStep(theme: SectorTheme): number {
  return THEME_STEP[theme];
}

/** Spawn target range of a sector. */
export function densityRange(theme: SectorTheme): [number, number] {
  const [lo, hi] = DENSITY_BASE[theme];
  return [lo, hi];
}

/** Largest swarm pack on a density step. */
export function swarmCap(step: number): number {
  return Math.min(SWARM_CAP_MAX, SWARM_CAP_BASE + SWARM_CAP_PER_STEP * Math.max(0, step - 1));
}

/** One in this many room packs is an elite guard. */
export function eliteEvery(step: number): number {
  return Math.max(ELITE_EVERY_MIN, ELITE_EVERY_BASE - Math.floor(step / 2));
}

/** One-based ordinal of a room pack on this floor. */
export function roomTemplateAt(ordinal: number, step: number, rng: Rng): TemplateId {
  if (ordinal % eliteEvery(step) === 0) return 'elite_guard';
  return rng.weighted(ROOM_TEMPLATE_WEIGHTS, (wt) => wt.weight + wt.perStep * step).id;
}

/** Progress band of a progress value (walk distance share of the route). */
export function progressBand(progress: number) {
  let band = C_PROGRESS_BANDS[0] as (typeof C_PROGRESS_BANDS)[number];
  for (let i = 0; i < C_PROGRESS_BANDS.length; i++) {
    const b = C_PROGRESS_BANDS[i] as (typeof C_PROGRESS_BANDS)[number];
    if (progress >= b.from) band = b;
  }
  return band;
}

/** Hex radius a pack of `size` must fit in around its seed (19 cells at 2, 37 at 3, 61 at 4). */
export function packRadius(size: number): number {
  return size <= 12 ? C_PACK_RADIUS_SMALL : C_PACK_RADIUS_LARGE;
}

export function roomSlots(area: number): number {
  for (let i = 0; i < C_ROOM_SLOTS.length; i++) {
    const s = C_ROOM_SLOTS[i] as (typeof C_ROOM_SLOTS)[number];
    if (area >= s.minArea) return s.slots;
  }
  return 1;
}

// ---------------------------------------------------------------- species by role

/** Species of a roster that can fill a role. Every role is backed by a built enemy kind. */
export function roleSpecies(eco: TilesetEcology, role: PackRole): readonly SpeciesSpec[] {
  switch (role) {
    case 'front':
      return eco.core.filter((s) => s.baseKind === 'standin' || s.baseKind === 'enforcer');
    case 'ranged':
      return eco.core.filter((s) => s.baseKind === 'drone' || s.baseKind === 'heretic');
    case 'runner':
      return eco.core.filter((s) => s.baseKind === 'runner');
    case 'heavy':
      return eco.heavy;
    case 'swarm':
      return eco.swarm;
    case 'elite':
      return eco.elite;
  }
}
