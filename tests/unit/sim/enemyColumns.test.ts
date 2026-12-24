import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { enemyColumns, readEnemy, rowOf, writeEnemy } from '../../../src/sim/systems/enemies/columns';
import { Body, Enemy, Facing, Position, Velocity } from '../../../src/sim/world/traits';
import { refSim } from './helpers';

const spawn = { pack: 3, elite: true, level: 7, awake: true };

test('the columns hold what the entity holds, in two worlds at once', () => {
  for (const sim of [refSim(13), refSim(14)]) {
    const e = spawnEnemy(sim, 'runner', 9, 11, spawn) as Entity;
    const c = enemyColumns(sim.world);
    const row = rowOf(e);
    expect(readEnemy(c, row)).toEqual(e.get(Enemy));
    expect({ x: c.position.x[row], z: c.position.z[row] }).toEqual(e.get(Position));
    expect({ x: c.velocity.x[row], z: c.velocity.z[row] }).toEqual(e.get(Velocity));
    expect({ radius: c.body.radius[row] }).toEqual(e.get(Body));
    expect({ angle: c.facing.angle[row], prev: c.facing.prev[row] }).toEqual(e.get(Facing));
  }
});

test('writing a record stores every field of the Enemy trait and touches no other enemy', () => {
  const sim = refSim(13);
  const e = spawnEnemy(sim, 'runner', 9, 11, spawn) as Entity;
  const other = spawnEnemy(sim, 'drone', 14, 11, spawn) as Entity;
  const before = other.get(Enemy);
  const c = enemyColumns(sim.world);
  // A value no field has yet, so a field that is left out shows up. A new field needs a line in columns.ts.
  const E = readEnemy(c, rowOf(e));
  const marks = Object.fromEntries(Object.keys(e.get(Enemy) ?? {}).map((key, i) => [key, `mark-${i}`]));
  writeEnemy(c, rowOf(e), { ...E, ...marks });
  expect(e.get(Enemy)).toEqual(marks);
  expect(other.get(Enemy)).toEqual(before);
});
