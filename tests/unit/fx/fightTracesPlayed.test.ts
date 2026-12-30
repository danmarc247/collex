/** Spec surface-wear, "Fights leave traces": thirty enemies killed in the running game with each weapon. */
import { describe, expect, test } from 'vitest';
import {
  TRACE_BUDGET,
  type TraceKind,
  WEAPON_TRACES,
} from '../../../src/game/view/fx/traces/traceTable.data';
import { WEAPON_CLASSES, type WeaponClass } from '../../../src/shared/worldVocab';
import type { SimInternal } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { type Command, noActions } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { heroAt, stage, zone } from './traceStage';

/** Plays the real game until thirty enemies are dead, drawing every step. */
function killThirty(sim: SimInternal, weapon: WeaponClass, each: (events: readonly SimEvent[]) => void) {
  const commands: Command[] = [
    { type: 'clear_enemies' },
    { type: 'god_mode', on: true },
    { type: 'level_up', levels: 14 },
    { type: 'spawn_item', tier: 2, weaponClass: weapon, equip: true },
    { type: 'spawn_enemy', kind: 'standin', count: 30, radius: 2 },
  ];
  let dead = 0;
  for (let n = 0; n < 60 * 120 && dead < 30; n++) {
    const a = noActions();
    if (n === 0) a.commands.push(...commands);
    else if (observeWorld(sim).enemies.length < 4)
      a.commands.push({ type: 'spawn_enemy', kind: 'standin', count: 8, radius: 2 });
    const p = heroAt(sim);
    let near = Number.POSITIVE_INFINITY;
    for (const { position: q } of observeWorld(sim).enemies) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d >= near) continue;
      near = d;
      Object.assign(a, { aimX: q.x, aimZ: q.z, moveTo: d > 2 ? { x: q.x, z: q.z } : null, attack: d < 5 });
    }
    step(sim, a);
    for (const e of sim.events) if (e.type === 'hit' && e.killed && !e.player) dead++;
    each(sim.events);
  }
  return dead;
}

describe('after a fight', () => {
  // Scenario: After a fight
  test.each(WEAPON_CLASSES)(
    '%s: thirty kills leave the traces of this weapon, within the limit',
    (weapon) => {
      const { fx, sim, draw } = stage('ultra');
      const dead = killThirty(sim as SimInternal, weapon, (events) => {
        draw(events);
        expect(fx.traces.count).toBeLessThanOrEqual(TRACE_BUDGET.ultra);
        expect(fx.decalsAlpha.count).toBeLessThanOrEqual(fx.decalsAlpha.capacity);
      });
      expect(dead).toBeGreaterThanOrEqual(30);
      const kinds = new Set(fx.traces.kinds());
      const { fired, struck, killed } = WEAPON_TRACES[weapon];
      for (const kind of [fired, struck, killed]) if (kind) expect(kinds, kind).toContain(kind);
      // Nothing that belongs only to another weapon.
      const own = new Set<TraceKind | null>([fired, struck, killed, 'burn']);
      for (const kind of kinds) expect(own, kind).toContain(kind);
      expect(fx.traces.count).toBeGreaterThanOrEqual(8);
    },
    60_000,
  );

  test('drawing them changes nothing in the game', () => {
    const play = (drawn: boolean) => {
      const sim = zone();
      const draw = drawn ? stage('ultra', sim).draw : () => {};
      killThirty(sim as SimInternal, 'shotgun', draw);
      return summarize(sim);
    };
    expect(play(true)).toEqual(play(false));
  }, 60_000);
});
