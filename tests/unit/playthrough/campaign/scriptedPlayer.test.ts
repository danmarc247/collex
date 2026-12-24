/** The scripted player of the campaign measurement, and one minute of its first zone. */
import { afterEach, describe, expect, test } from 'vitest';
import { destroySim } from '../../../../src/sim/create';
import { generateItem, type WeaponClass } from '../../../../src/sim/items';
import { hurtPlayer, spawnEnemy } from '../../../../src/sim/systems/combat';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { spawnDrops } from '../../../../src/sim/systems/loot';
import { cellAt } from '../../../../src/sim/world/nav';
import { Enemy, Health, Inventory, Position, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { makeSim, must, refSim } from '../../sim/helpers';
import { gateTo, newCharacter } from './campaign';
import { campaignTable } from './report';
import { ScriptedPlayer } from './scriptedPlayer';
import { playZone, tryZone } from './visit';

let open: SimInternal[] = [];
afterEach(() => {
  for (const sim of open) destroySim(sim);
  open = [];
});

const at = (sim: SimInternal) => ({ ...(sim.player?.get(Position) ?? { x: 0, z: 0 }) });

function giveWeapon(sim: SimInternal, weaponClass: WeaponClass, level: number): number {
  const inv = must(sim.world.get(Inventory));
  const item = generateItem(sim.rng.loot, inv, { tier: 1, level, kind: 'weapon', weaponClass });
  inv.items.push(item);
  return item.id;
}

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
    // Plays two minutes of the game, 15 s on a free machine.
  }, 90_000);

  test('a timeout records nearby enemies and only the last six seconds of decisions', () => {
    const p = newCharacter(7, 'rifle');
    open.push(p.sim);
    const attempt = tryZone(p, gateTo('corroded_noir'), 420);
    expect(attempt.end).toBe('lost');
    const trace = JSON.parse(must(attempt.lostAt));
    expect(trace.decisions).toHaveLength(12);
    expect(trace.decisions[0].step).toBe(90);
    expect(trace.decisions.at(-1)).toMatchObject({
      step: 420,
      attack: expect.any(Boolean),
      move: [expect.any(Number), expect.any(Number)],
    });
    const pos = at(p.sim);
    const nearest = [...p.sim.world.query(Enemy, Position)]
      .map((e) => {
        const q = must(e.get(Position));
        return Math.hypot(q.x - pos.x, q.z - pos.z);
      })
      .sort((a, b) => a - b)
      .slice(0, 5);
    expect(trace.enemies.map((e: { x: number; z: number }) => Math.hypot(e.x - pos.x, e.z - pos.z))).toEqual(
      nearest,
    );
  });

  test('a failed campaign stops after five mortal visits without switching on invulnerability', () => {
    const p = newCharacter(7, 'halberd');
    open.push(p.sim);
    const play = p.play.bind(p);
    p.play = (before) => {
      play((actions) => {
        before?.(actions);
        for (const command of actions.commands) {
          if (command.type === 'god_mode' && command.on) throw new Error('assisted campaign attempt');
        }
      });
      if (p.sim.world.get(Run)?.scene !== 'hub') hurtPlayer(p.sim, 1e6, 0, 0, 0, null);
    };
    const row = playZone(p, 'corroded_noir', () => gateTo('corroded_noir'));
    expect(row.tries.map((attempt) => attempt.end)).toEqual(Array(5).fill('dead'));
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
    const rifle = giveWeapon(sim, 'rifle', 3);
    p.play();
    expect(inv.equipped.weapon?.id).toBe(rifle);
    giveWeapon(sim, 'halberd', 20);
    p.play();
    expect(inv.equipped.weapon?.id).toBe(rifle);
  });

  test('steps around cover to shoot at an enemy behind it', () => {
    const sim = refSim();
    const p = new ScriptedPlayer(sim, 'rifle');
    giveWeapon(sim, 'rifle', 1);
    const from = at(sim);
    const place = { x: from.x + 5, z: from.z };
    for (let dz = -1.5; dz <= 1.5; dz += 0.5) sim.nav.walk[cellAt(sim.nav, from.x + 2.5, from.z + dz)] = 0;
    const enemy = spawnEnemy(sim, 'enforcer', place.x, place.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const full = enemy.get(Health)?.hp ?? 0;
    for (let i = 0; i < 600 && (enemy.get(Health)?.hp ?? 0) === full; i++) {
      p.play();
      if (sim.world.has(enemy)) enemy.set(Position, place);
    }
    expect(enemy.get(Health)?.hp ?? 0).toBeLessThan(full);
  });

  test('a sleeping enemy does not draw it away from a drop, an awake one does', () => {
    const sim = refSim();
    const p = new ScriptedPlayer(sim, 'halberd');
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('no bag');
    const { x, z } = at(sim);
    const item = generateItem(sim.rng.loot, inv, { tier: 1, level: 1, kind: 'boots' });
    spawnDrops(sim, x + 7, z, [{ what: 'item', amount: 1, tier: 1, item }]);
    p.play();
    expect(p.bot.mode).toBe('LOOT');
    const enemy = spawnEnemy(sim, 'enforcer', x - 8, z, { pack: 1, elite: false, level: 1, awake: false });
    p.play();
    expect(p.bot.mode).toBe('LOOT');
    enemy.set(Enemy, { ...must(enemy.get(Enemy)), awake: true });
    p.play();
    expect(p.bot.mode).toBe('COMBAT');
  });
});

test('campaign records the operatives and three sovereign phases without counting dialogue', () => {
  const save = saveAt(4, { level: 30, cleared: 3, loadout: { tier: 3, weapon: 'rifle' } });
  const sim = makeSim({ scene: 'hub', seed: 7, save });
  const p = new ScriptedPlayer(sim, 'rifle');
  const attempt = tryZone(p, {
    type: 'deploy_finale',
    chapter15Told: true,
    knowledge: 90,
    chapterTold: false,
  });
  expect(attempt.end).toBe('clear');
  const ticks = must(attempt.finaleTicks);
  const pressure = must(attempt.bosses.find((f) => f.zoneBoss)?.pressure);
  expect(pressure.rings).toBeGreaterThan(0);
  expect(pressure.lasers).toBeGreaterThan(0);
  expect(pressure.specialHits).toBeLessThanOrEqual(pressure.rings + pressure.lasers);
  expect(ticks.every((n) => n > 0)).toBe(true);
  expect(ticks.reduce((a, b) => a + b, 0)).toBeLessThan(attempt.steps);
  const text = campaignTable(
    {
      seed: 7,
      weapon: 'rifle',
      stopped: null,
      rows: [
        {
          zone: 'wet_room_finale',
          tries: [attempt],
          levelIn: 30,
          levelOut: 30,
          arena: { skills: null, weaponOnly: null },
        },
      ],
    },
    'fixture',
  );
  expect(text).toContain(ticks.map((n) => (n / 60).toFixed(1)).join(' / '));
}, 30000);

test('ignoring attack warnings leaves combat enabled without reacting to marks', () => {
  const sim = refSim();
  const p = new ScriptedPlayer(sim, 'halberd');
  p.reactToMarks = false;
  const { x, z } = at(sim);
  p.watch({ x, z, range: 2, arc: Math.PI * 2, angle: 0, steps: 60 });
  for (let i = 0; i < 14; i++) p.play();
  expect(p.strikesIn()).toBeNull();
});
