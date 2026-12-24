import { expect, test, vi } from 'vitest';
import { relicCue } from '../../../src/game/view/fx/cues';
import type { Particles } from '../../../src/game/view/fx/particles';
import { sectorRelicCue } from '../../../src/game/view/fx/sectorRelicCue';
import { Trails } from '../../../src/game/view/fx/trails';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { SimEvent } from '../../../src/sim/world/events';

type RelicEvent = Extract<SimEvent, { type: 'relic' }>;
const LATER = SIGNATURE_RELICS.slice(6).map((r) => r.effect);

function draw(effect: RelicEvent['effect'], calm: boolean) {
  const trails = new Trails();
  const shock = vi.spyOn(trails, 'shock');
  const burst = vi.fn();
  const e: RelicEvent = { type: 'relic', effect, x: 2, z: 3, radius: 1, line: { x: 6, z: 3 } };
  const own = sectorRelicCue(e, trails, { burst }, 1, 0, calm);
  return { own, shock: shock.mock.calls, burst };
}

/** Places and sizes only: neither colour nor motion. */
const shape = (effect: RelicEvent['effect']) =>
  JSON.stringify(draw(effect, true).shock.map(([, x, z, r]) => [x, z, r].map((n) => n.toFixed(2))));

test('each of the nine relics draws a shape of its own, also without colour and motion', () => {
  expect(LATER).toHaveLength(9);
  expect(new Set(LATER.map(shape)).size).toBe(9);
});

test.each(LATER)('%s: reduced motion or flashing leaves still rings and no sparks', (effect) => {
  const { own, shock, burst } = draw(effect, true);
  expect(own).toBe(true);
  expect(shock.length).toBeGreaterThan(0);
  expect(shock.every((call) => call[5] === true)).toBe(true);
  expect(burst).not.toHaveBeenCalled();
});

test('the relics of Sector I keep their mark', () => {
  expect(draw('dead_channel', false).own).toBe(false);
  const trails = new Trails();
  const shock = vi.spyOn(trails, 'shock');
  const particles = { burst: vi.fn() } as unknown as Particles;
  relicCue({ type: 'relic', effect: 'dead_channel', x: 1, z: 1, radius: 2 }, trails, particles, 1, 0, false);
  expect(shock.mock.calls).toEqual([['static', 1, 1, 2, 0]]);
});
