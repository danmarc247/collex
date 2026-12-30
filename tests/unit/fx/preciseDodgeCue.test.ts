/** Spec tactical-combat: a precise dodge answers with a ring, a sound and a number. */
import { expect, test, vi } from 'vitest';
import { resolveSound } from '../../../src/engine/audio/sounds';
import { createFloats } from '../../../src/game/hudSync/floats';
import { passiveCue } from '../../../src/game/view/fx/combatCues';
import { Trails } from '../../../src/game/view/fx/trails';

const event = { type: 'preciseDodge', x: 1, z: 2, energy: 14.6 } as const;

// Scenario: Refund shown
test('the ring opens at the hero and stands still when motion is reduced', () => {
  const trails = new Trails();
  const shock = vi.spyOn(trails, 'shock');
  passiveCue(event.type, { x: 3, z: 4, ok: true }, trails, 2, false);
  passiveCue(event.type, { x: 3, z: 4, ok: true }, trails, 2, true);
  expect(shock.mock.calls).toEqual([
    ['precise', 3, 4, 1, 2, false],
    ['precise', 3, 4, 1, 2, true],
  ]);
});

test('it has a sound, and the text over the hero names what came back', () => {
  expect(resolveSound(event)).toBe('precise_dodge');
  const floats = createFloats(() => ({ x: 0, y: 0 }) as never);
  floats.read([event], { x: 3, z: 4 });
  floats.advance({} as never, { w: 100, h: 100 } as never, 0);
  expect(floats.shown.map((f) => f.text)).toEqual(['+15 Stamina']);
});
