import { trait } from 'koota';

export const VolatileSlagCloud = trait({
  x: 0,
  z: 0,
  radius: 3.5,
  remainingSteps: 180,
  tickTimer: 30,
  tickIntervalSteps: 30,
  damagePerTick: 6,
  sourceEntity: 0,
});
