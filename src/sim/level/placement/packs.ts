import type { SpeciesSpec, TilesetEcology } from '../../enemies/ecology';
import type { Rng } from '../../rng';
import {
  DENSITY_BASE,
  DENSITY_LO_CAP,
  DENSITY_PER_STEP,
  ELITE_EVERY_BASE,
  ELITE_EVERY_MIN,
  type PackRole,
  ROOM_TEMPLATE_WEIGHTS,
  STACKS_FLOORS_PER_STEP,
  SWARM_CAP_BASE,
  SWARM_CAP_MAX,
  SWARM_CAP_PER_STEP,
  type TemplateId,
  THEME_STEP,
} from '../placementTuning';
import { MAX_SPAWNS, type SectorTheme } from '../tuning';
import { C_PACK_RADIUS_LARGE, C_PACK_RADIUS_SMALL, C_PROGRESS_BANDS, C_ROOM_SLOTS } from './constants';

// ---------------------------------------------------------------- curve helpers

/** Density step: tenement 0, foundry 1, Stacks floor d -> floor(d / 2). */
export function densityStep(theme: SectorTheme, depth: number): number {
  return theme === 'stacks' ? Math.floor(Math.max(0, depth) / STACKS_FLOORS_PER_STEP) : THEME_STEP[theme];
}

/** Spawn target range of a sector. */
export function densityRange(theme: SectorTheme, depth: number): [number, number] {
  const [lo, hi] = DENSITY_BASE[theme];
  if (theme !== 'stacks') return [lo, hi];
  const add = densityStep(theme, depth) * DENSITY_PER_STEP;
  return [Math.min(DENSITY_LO_CAP, lo + add), Math.min(MAX_SPAWNS, hi + add)];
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
