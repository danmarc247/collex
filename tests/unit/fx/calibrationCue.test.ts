import { expect, test, vi } from 'vitest';
import { calibrationCue } from '../../../src/game/view/fx/calibrationCue';
import type { SimEvent } from '../../../src/sim/world/events';

type Vendor = Extract<SimEvent, { type: 'vendor' }>;
const event = (action: Vendor['action']): Vendor => ({
  type: 'vendor',
  station: 'proptable',
  action,
  item: null,
});

function play(action: Vendor['action'], calm: boolean, stations = [{ kind: 'proptable', x: 12, z: 5 }]) {
  const shock = vi.fn();
  const burst = vi.fn();
  calibrationCue(event(action), stations, { shock }, { burst }, 1, 3, calm);
  return { shock, burst };
}

test('a calibration throws sparks and a ring at the bench, not at the hero', () => {
  const { shock, burst } = play('calibrate', false);
  expect(shock).toHaveBeenCalledWith('calibrate', 12, 5, 1, 3, false);
  expect(burst.mock.calls[0]?.slice(0, 4)).toEqual(['sparks', 12, expect.any(Number), 5]);
});

test('reduced motion keeps a still ring and drops the sparks', () => {
  const { shock, burst } = play('calibrate', true);
  expect(shock).toHaveBeenCalledWith('calibrate', 12, 5, 1, 3, true);
  expect(burst).not.toHaveBeenCalled();
});

test('a refused calibration, another service or a level without a bench leaves no mark', () => {
  for (const { shock } of [play('denied', false), play('scrap', false), play('calibrate', false, [])])
    expect(shock).not.toHaveBeenCalled();
});
