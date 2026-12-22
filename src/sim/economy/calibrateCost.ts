import { linear } from '../curves';
import type { Item } from '../items';
import { CALIBRATE_BASE, CALIBRATE_PER_LEVEL, CALIBRATE_STEP } from './tuning';

export function calibrateCost(item: Pick<Item, 'level' | 'calibration'>): number {
  return Math.max(
    1,
    Math.round(
      linear(CALIBRATE_BASE, CALIBRATE_PER_LEVEL, item.level) * linear(1, CALIBRATE_STEP, item.calibration),
    ),
  );
}
