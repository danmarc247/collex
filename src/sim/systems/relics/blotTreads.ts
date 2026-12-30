/** Paint Shock Boots: a dodge that crosses paint staggers normal enemies within 1 m of its path. */

import { DODGE } from '../../tuning';
import { Paint } from '../../world/events';
import { Body, Enemy, Position } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { paintAt } from '../paint';
import { distanceToSegment } from './geometry';
import { isNormalEnemy, relicRuntime, staggerNormal } from './runtime';
import { RELIC_RULES } from './tuning';

/** Follows the running dodge; call once per step after the player moved. */
export function blotTreadsStep(sim: SimInternal): void {
  if (!sim.p.effects.has('blot_treads')) return;
  const rt = relicRuntime(sim);
  const start = sim.events.find((ev) => ev.type === 'dodge');
  if (start) {
    rt.dodge = { path: [{ x: start.x, z: start.z }], steps: DODGE.steps, painted: false, hit: new Set() };
  }
  const d = rt.dodge;
  if (!d) return;
  const { x, z } = must(must(sim.player).get(Position));
  if (start) d.painted = paintAt(sim, start.x, start.z) !== Paint.NONE;
  d.path.push({ x, z });
  if (!d.painted && paintAt(sim, x, z) !== Paint.NONE) d.painted = true;
  if (d.painted) {
    for (const e of sim.world.query(Enemy, Position, Body)) {
      if (d.hit.has(e) || !isNormalEnemy(e)) continue;
      const p = must(e.get(Position));
      const reach = RELIC_RULES.blot.reach + must(e.get(Body)).radius;
      const near = d.path.some((a, i) => {
        const b = d.path[i + 1];
        return b !== undefined && distanceToSegment(p, a, b) <= reach;
      });
      if (!near) continue;
      if (d.hit.size === 0) emit(sim, { type: 'relic', effect: 'blot_treads', x, z, radius: 1.4 });
      d.hit.add(e);
      staggerNormal(sim, e, 'blot_treads', p);
    }
  }
  d.steps--;
  if (d.steps <= 0) rt.dodge = null;
}
