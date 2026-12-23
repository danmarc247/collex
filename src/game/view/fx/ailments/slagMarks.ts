/**
 * The floor marks of slag clouds, read from the state of the world: the rim is the true radius and the
 * filling shrinks to nothing with the time that is left. No hazard stripes, since the cloud never hurts
 * the player.
 */
import { COMBO_DETONATION_DEFS } from '../../../../sim/systems/ailmentCombos';
import { DECAL, type DecalBatch, decalSpec } from '../decals';
import { AILMENT_COLOR } from './colors.data';

const LOOK = { alpha: 0.32, lift: 0.03, most: 12 } as const;

interface Cloud {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly remainingSteps: number;
}

const spec = decalSpec();
spec.shape = DECAL.disk;
spec.y = LOOK.lift;
spec.alpha = LOOK.alpha;
spec.color.setHex(AILMENT_COLOR.slag);

export function drawSlagMarks(clouds: readonly Cloud[], alpha: number, batch: DecalBatch): void {
  const steps = COMBO_DETONATION_DEFS.volatile_slag.cloudDurationSteps;
  for (let i = 0; i < clouds.length && i < LOOK.most; i++) {
    const c = clouds[i] as Cloud;
    spec.x = c.x;
    spec.z = c.z;
    spec.sx = c.radius;
    spec.sz = c.radius;
    spec.fill = Math.min(1, Math.max(0, (c.remainingSteps - alpha) / steps));
    batch.push(spec);
  }
}
