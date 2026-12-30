/**
 * The calls of the partner on duty. Runs last in the step and only looks: it writes its own record and
 * no trait, navigation field, random stream or event, so a run is the same with and without a partner.
 */
import type { Level } from '../../level';
import type { Sim } from '../../world/sim';
import { Clock, Facing, Position, Run } from '../../world/traits';
import { must, type SimInternal } from '../internal';
import { findCast, followCast, type Mark, noteMarks, type RunningCast } from './cast';
import { findFlank, followFlank, type Hero, huntingGroups } from './flank';
import { lastCount, nearestEnemy, wayToNearest } from './lastEnemies';
import { partnerOnDuty, partnerRank } from './state';
import { PARTNER } from './tuning';
import { PARTNER_CALL, type PartnerCall, type PartnerId } from './types';

interface CallRecord {
  level: Level | null;
  call: PartnerCall | null;
  /** The attack behind a `cast` call. */
  cast: RunningCast | null;
  /** Floor marks of elites and bosses that have not landed yet. */
  marks: Mark[];
  calls: number;
  /** No new call before this tick. */
  quietUntil: number;
  /** Groups of this floor that had their flank call. */
  readonly told: Set<number>;
  /** The group seen on the last looks, and on how many in a row. */
  seen: { pack: number; looks: number };
  readonly buffer: { field?: Uint16Array };
}

type SimWithCalls = Sim & { partnerCalls?: CallRecord };

const fresh = (): CallRecord => ({
  level: null,
  call: null,
  cast: null,
  marks: [],
  calls: 0,
  quietUntil: 0,
  told: new Set(),
  seen: { pack: -1, looks: 0 },
  buffer: {},
});

/** The call being made, or null. The HUD and the floor marks read this every frame. */
export const readPartnerCall = (sim: Sim): PartnerCall | null =>
  (sim as SimWithCalls).partnerCalls?.call ?? null;

export function partnerStep(sim: SimInternal): void {
  const s = sim as SimInternal & SimWithCalls;
  const operator = partnerOnDuty(sim);
  const playing = sim.world.get(Run)?.flow === 'playing';
  const hero = operator && playing ? heroOf(sim) : null;
  if (!operator || !hero) {
    if (s.partnerCalls) s.partnerCalls.call = null;
    return;
  }
  s.partnerCalls ??= fresh();
  const rec = s.partnerCalls;
  if (rec.level !== sim.level) {
    rec.level = sim.level;
    rec.call = null;
    rec.quietUntil = 0;
    rec.told.clear();
    rec.marks = [];
    rec.seen = { pack: -1, looks: 0 };
  }
  const { tick } = must(sim.world.get(Clock));
  if (rec.call && rec.call.operator !== operator) rec.call = null;
  if (PARTNER_CALL[operator] === 'cast') rec.marks = noteMarks(sim, rec.marks, tick);
  if (rec.call) {
    rec.call = follow(sim, rec, rec.call, hero, tick);
    // A gap follows every call, however it ended.
    if (!rec.call) rec.quietUntil = tick + PARTNER[PARTNER_CALL[operator]].gap;
    return;
  }
  if (tick % PARTNER.lookEvery === 0 && tick >= rec.quietUntil)
    rec.call = look(sim, rec, operator, hero, tick);
}

function heroOf(sim: SimInternal): Hero | null {
  const at = sim.player?.get(Position);
  const facing = sim.player?.get(Facing);
  return at && facing ? { x: at.x, z: at.z, angle: facing.angle } : null;
}

/** Looks for a new call of this operator's kind. */
function look(
  sim: SimInternal,
  rec: CallRecord,
  operator: PartnerId,
  hero: Hero,
  tick: number,
): PartnerCall | null {
  const rank = partnerRank(sim, operator);
  const base = { id: rec.calls + 1, operator, since: tick };
  switch (PARTNER_CALL[operator]) {
    case 'flank': {
      const group = findFlank(huntingGroups(sim, hero), rank, rec.told);
      const looks = group && rec.seen.pack === group.pack ? rec.seen.looks + 1 : 1;
      rec.seen = { pack: group?.pack ?? -1, looks };
      if (!group || looks < PARTNER.flank.looks) return null;
      rec.told.add(group.pack);
      rec.calls++;
      return { ...base, kind: 'flank', pack: group.pack, count: group.count, x: group.x, z: group.z };
    }
    case 'cast': {
      const cast = findCast(sim, hero, rank, rec.marks, tick);
      if (!cast) return null;
      rec.cast = cast;
      rec.calls++;
      return castCall(base, cast);
    }
    case 'last': {
      const count = lastCount(sim, rank);
      if (count === 0 || nearestEnemy(sim, hero) < PARTNER.last.clear) return null;
      const way = wayToNearest(sim, hero, rec.buffer);
      if (!way) return null;
      rec.calls++;
      return { ...base, kind: 'last', count, ...way };
    }
  }
}

const castCall = (
  base: Pick<PartnerCall, 'id' | 'operator' | 'since'>,
  { entity, cast, elapsed, steps, x, z }: RunningCast,
): PartnerCall => ({
  ...base,
  kind: 'cast',
  entity: entity as number,
  cast,
  progress: elapsed / steps,
  x,
  z,
});

/** The running call with fresh numbers, or null once its reason is gone. */
function follow(
  sim: SimInternal,
  rec: CallRecord,
  call: PartnerCall,
  hero: Hero,
  tick: number,
): PartnerCall | null {
  const { id, operator, since } = call;
  switch (call.kind) {
    case 'flank': {
      if (tick - since >= PARTNER.flank.lasts) return null;
      const g = followFlank(huntingGroups(sim, hero), call.pack);
      return g && { ...call, count: g.count, x: g.x, z: g.z };
    }
    case 'cast': {
      const now = rec.cast && followCast(sim, rec.cast, tick);
      if (!now) return null;
      rec.cast = now;
      return castCall({ id, operator, since }, now);
    }
    case 'last': {
      const count = lastCount(sim, partnerRank(sim, operator));
      if (count === 0 || nearestEnemy(sim, hero) < PARTNER.last.near) return null;
      if ((tick - since) % PARTNER.last.routeEvery !== 0)
        return count === call.count ? call : { ...call, count };
      const way = wayToNearest(sim, hero, rec.buffer);
      return way && { ...call, count, ...way };
    }
  }
}
