import { expect, test, vi } from 'vitest';
import { hashString } from '../../../src/sim/core';
import { killEnemy } from '../../../src/sim/systems/combat';
import { paintGrid } from '../../../src/sim/systems/paint';
import { Paint } from '../../../src/sim/world/events';
import { must, placePlayer, refSim, spawn } from './helpers';

function kill(radius: number, crit = false) {
  const sim = refSim();
  placePlayer(sim, 10, 10);
  const enemy = spawn(sim, 'standin', 13, 14);
  if (crit) sim.p.effects.add('cut_to_black');
  sim.p.stats.splatterPct = (radius / 2 - 1) * 100;
  vi.spyOn(sim.rng.combat, 'next').mockReturnValueOnce(0.5);
  killEnemy(sim, enemy, crit);
  return sim.events.filter((e) => e.type === 'splat');
}
test('a two metre kill drags paint along the 3,4 blow', () => {
  const s = must(kill(2)[0]);
  expect(s).toMatchObject({ x: 13, z: 14, radius: 2, kill: true, streak: 2.6, paint: Paint.CRIMSON });
  expect(Math.abs(s.angle - Math.atan2(4, 3))).toBeLessThanOrEqual(0.4);
});
test('a splatter bonus cannot stretch a kill beyond 3.5 metres', () => {
  expect(kill(3)[0]).toMatchObject({ radius: 3, streak: 3.5 });
});
test('cut to black keeps the second splat round and void', () => {
  expect(kill(2, true)[1]).toEqual({
    type: 'splat',
    x: 13,
    z: 14,
    radius: 0.5,
    paint: Paint.VOID,
    angle: 0,
    streak: 0,
  });
});
test('scripted kills preserve the pre-brush grid, event order and combat stream', () => {
  const sim = refSim();
  for (let i = 0; i < 5; i++) killEnemy(sim, spawn(sim, 'standin', 9 + i, 12 + i), i === 2);
  const splats = sim.events.filter((e) => e.type === 'splat');
  expect({
    grid: hashString(paintGrid(sim).cells.join(',')),
    events: sim.events.map((e) => e.type),
    colors: splats.map((s) => s.paint),
    radii: splats.map((s) => s.radius),
    stream: Array.from({ length: 4 }, () => sim.rng.combat.next()),
  }).toEqual({
    colors: [2, 2, 2, 2, 2],
    events: [
      'level',
      'exitOpen',
      'death',
      'splat',
      'drop',
      'drop',
      'compliance',
      'death',
      'splat',
      'drop',
      'compliance',
      'death',
      'splat',
      'drop',
      'compliance',
      'death',
      'splat',
      'drop',
      'levelUp',
      'compliance',
      'death',
      'splat',
      'drop',
      'compliance',
    ],
    grid: 4260239787,
    radii: [2.306381815671921, 2.1346378147602083, 1.8904745280742647, 2.614925187826157, 1.859367096424103],
    stream: [0.2742387652397156, 0.06321471929550171, 0.013428807258605957, 0.5948475003242493],
  });
});
