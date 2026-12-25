import { expect, test, vi } from 'vitest';
import { passiveCue } from '../../../src/game/view/fx/combatCues';
import { Trails } from '../../../src/game/view/fx/trails';

const hero = { x: 3, z: 4, ok: true };

test.each([
  ['deflect', 'deflect'],
  ['cheatDeath', 'lastStand'],
])('%s draws its ring at the hero, still when motion is reduced', (phase, ring) => {
  const trails = new Trails();
  const shock = vi.spyOn(trails, 'shock');
  passiveCue(phase, hero, trails, 2, false);
  passiveCue(phase, hero, trails, 2, true);
  expect(shock.mock.calls).toEqual([
    [ring, 3, 4, 1, 2, false],
    [ring, 3, 4, 1, 2, true],
  ]);
});

test('other phases and a missing hero draw nothing', () => {
  const trails = new Trails();
  const shock = vi.spyOn(trails, 'shock');
  passiveCue('proc', hero, trails, 0, false);
  passiveCue('expire', hero, trails, 0, false);
  passiveCue('deflect', { ...hero, ok: false }, trails, 0, false);
  expect(shock).not.toHaveBeenCalled();
});
