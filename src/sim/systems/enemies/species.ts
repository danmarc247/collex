/** Which species an enemy of the floor is, as far as its body, its speed and its reach go. */
import type { Entity, World } from 'koota';
import { PLAIN_BODY, type SpeciesBody, speciesBody, speciesById } from '../../enemies';
import type { EnemyKind } from '../../level';
import type { EnemyStats } from '../../tuning';
import { Body } from '../../world/traits';
import type { EnemyLiveState } from '../combat';
import { createEnemyMap } from '../enemyMap';
import { resolveEffectiveEnemyStats } from '../enemyStats';
import { must, type SimInternal } from '../internal';
import { supportStats } from '../supportRoles/state';

interface SpeciesRecord {
  readonly body: SpeciesBody;
  /** The numbers this enemy fights with, and the archetype they were made for. */
  stats: EnemyStats | null;
  archetype: string | undefined;
}

const records = createEnemyMap<SpeciesRecord>();

/** Gives a freshly spawned enemy the body of its species. */
export function setSpecies(sim: SimInternal, e: Entity, id: string | undefined): void {
  const body = speciesBody(id ? speciesById(id) : undefined);
  if (body === PLAIN_BODY) return;
  records.ensure(sim.world).set(e, { body, stats: null, archetype: undefined });
  e.set(Body, { radius: must(e.get(Body)).radius * body.size });
}

/** Size factor of an enemy on top of the size of its kind. 1 for an enemy without a species. */
export const speciesSize = (world: World, e: Entity): number => records.get(world)?.get(e)?.body.size ?? 1;

/** Per-world species record map for hoisted hot-loop membership checks. */
export const speciesRecords = (world: World) => records.get(world);

/** Melee reaches as far as the body is large. Shots and throws keep their range. */
function scaled(S: EnemyStats, { size, speed }: SpeciesBody): EnemyStats {
  const near = S.keepMax > 0 ? 1 : size;
  return {
    ...S,
    speed: S.speed * speed,
    radius: S.radius * size,
    engage: S.engage * near,
    reach: S.reach * near,
  };
}

/** The numbers an enemy fights with: those of its kind or archetype, with the factors of its species. */
export function enemyStatsOf(
  sim: SimInternal,
  e: Entity,
  E: { kind: EnemyKind },
  live: EnemyLiveState | undefined,
): EnemyStats {
  const own = supportStats(sim.world, e);
  if (own) return own;
  const archetype = live?.archetypeId ?? sim.sector2EntityMeta?.[e as number]?.archetypeId;
  const record = records.get(sim.world)?.get(e);
  if (!record) return resolveEffectiveEnemyStats(E, live, archetype);
  if (!record.stats || record.archetype !== archetype) {
    record.stats = scaled(resolveEffectiveEnemyStats(E, live, archetype), record.body);
    record.archetype = archetype;
  }
  return record.stats;
}
