/** Puts the rival of a run on its floor: an elite that is there already gets a name and a technique. */
import type { Entity } from 'koota';
import { Position } from '../../world/traits';
import { isPaidEnemy } from '../campaignXp';
import { must, type SimInternal } from '../internal';
import { lateZone } from '../lateSectorProgress';
import { activeReplay } from '../replayContracts/active';
import { openRunSeed } from '../zoneRuns';
import { type Candidate, inspectorCandidates } from './candidates';
import { INSPECTOR_NAMES } from './inspectors.data';
import { rollInspector } from './roll';
import { inspectorOrder, setInspectorState } from './state';
import { newTechnique } from './techniques';
import { INSPECTOR_TECHNIQUES, type InspectorRoll, type InspectorTechnique } from './types';

/** The elites of Sector V answer a broken shield with the same barrage: two of them would hide each other. */
const techniquesOf = (zoneId: string): readonly InspectorTechnique[] =>
  lateZone(zoneId)?.sectorId === 'sector5'
    ? INSPECTOR_TECHNIQUES.filter((id) => id !== 'barrage')
    : INSPECTOR_TECHNIQUES;

function rollFor(sim: SimInternal, zoneId: string, totalFloors: number): InspectorRoll | null {
  const order = inspectorOrder(sim);
  if (order === 'none') return null;
  if (order) return { ...order, name: INSPECTOR_NAMES[order.technique][0] ?? '', place: 0 };
  const seed = openRunSeed(sim, zoneId);
  return seed === null ? null : rollInspector(seed, totalFloors, techniquesOf(zoneId));
}

/** Only a heavy body leaps: a caster keeps farther away than the leap reaches. */
const fits = (technique: InspectorTechnique) => (c: Candidate) =>
  technique !== 'leap' || c.spawn.kind === 'enforcer';

/**
 * Call when the floor stands with all its enemies. Nothing is spawned and nothing is taken away, so the
 * number of enemies, the quota, XP and drops are those of the floor. A rival that already paid in this run is
 * an ordinary elite from then on.
 */
export function placeInspector(sim: SimInternal, placed: readonly { readonly entity: Entity }[]): void {
  setInspectorState(sim, undefined);
  const replay = activeReplay(sim);
  if (!replay) return;
  let roll = rollFor(sim, replay.zoneId, replay.totalFloors);
  if (!roll || roll.floor !== replay.floor) return;
  const all = inspectorCandidates(sim.level, sim.nav);
  let legal = all.filter(fits(roll.technique));
  if (legal.length === 0) {
    legal = all;
    roll = { ...roll, technique: 'volley' };
  }
  const entity = placed[legal[Math.floor(roll.place * legal.length)]?.index ?? -1]?.entity;
  if (entity === undefined || isPaidEnemy(sim, entity)) return;
  const { x, z } = must(entity.get(Position));
  setInspectorState(sim, {
    level: sim.level,
    entity,
    roll,
    x,
    z,
    warnedAt: -1,
    contactAt: -1,
    beatenAt: -1,
    missed: false,
    technique: newTechnique(roll.technique),
  });
}
