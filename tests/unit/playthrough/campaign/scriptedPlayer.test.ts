/** The scripted player of the campaign measurement, and one minute of its first zone. */
import { afterEach, describe, expect, test } from 'vitest';
import { destroySim } from '../../../../src/sim/create';
import { generateItem } from '../../../../src/sim/items';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Health, Inventory, Position } from '../../../../src/sim/traits';
import { refSim } from '../../sim/helpers';
import { gateTo, newCharacter } from './campaign';
import { ScriptedPlayer } from './scriptedPlayer';
import { tryZone } from './visit';

let open: SimInternal[] = [];
afterEach(() => {
  for (const sim of open) destroySim(sim);
  open = [];
});

const at = (sim: SimInternal) => ({ ...(sim.player?.get(Position) ?? { x: 0, z: 0 }) });

describe('scripted player', () => {
  test('one minute in the first zone, the same twice', () => {
    const minute = () => {
      const p = newCharacter(7, 'halberd');
      open.push(p.sim);
      // The numbers of the enemies in `lostAt` belong to the world, not to the play.
      return { ...tryZone(p, gateTo('corroded_noir'), 3600), lostAt: undefined };
    };
    const first = minute();
    expect(first.kills).toBeGreaterThan(5);
    expect(first.floor).toBe(1);
    expect(minute()).toEqual(first);
  });

  test('a locked zone is refused at the gate', () => {
    const p = newCharacter(7, 'halberd');
    open.push(p.sim);
    expect(tryZone(p, gateTo('subdeck_media'), 60).end).toBe('refused');
  });

  test('leaves a marked circle before it strikes', () => {
    const sim = refSim();
    const p = new ScriptedPlayer(sim, 'halberd');
    const { x, z } = at(sim);
    p.watch({ x, z, range: 2, arc: Math.PI * 2, angle: 0, steps: 60 });
    for (let i = 0; i < 58; i++) p.play();
    expect(Math.hypot(at(sim).x - x, at(sim).z - z)).toBeGreaterThan(2.4);
  });

  test('injects one stim below 40 % and none above', () => {
    const sim = refSim();
    const p = new ScriptedPlayer(sim, 'halberd');
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('no bag');
    inv.stims = 5;
    const setHealth = (share: number) => {
      const max = sim.player?.get(Health)?.max ?? 1;
      sim.player?.set(Health, { hp: max * share, max });
    };
    setHealth(0.45);
    p.play();
    expect(inv.stims).toBe(5);
    setHealth(0.3);
    p.play();
    p.play();
    expect(inv.stims).toBe(4);
  });

  test('puts on a better weapon of its class and keeps it over another class', () => {
    const sim = refSim();
    const p = new ScriptedPlayer(sim, 'rifle');
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('no bag');
    const give = (weaponClass: 'rifle' | 'halberd', level: number) => {
      const item = generateItem(sim.rng.loot, inv, { tier: 1, level, kind: 'weapon', weaponClass });
      inv.items.push(item);
      return item.id;
    };
    const rifle = give('rifle', 3);
    p.play();
    expect(inv.equipped.weapon?.id).toBe(rifle);
    give('halberd', 20);
    p.play();
    expect(inv.equipped.weapon?.id).toBe(rifle);
  });
});
