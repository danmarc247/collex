/** Creates the targets of a setup and restores them. */

import { round2 } from '../../math/rounding';
import type { ProvingBayState, ProvingTarget } from '../../world/provingBay';
import {
  PROVING_AILMENTS,
  PROVING_MODE_SPECS,
  type ProvingMode,
  type ProvingVec2,
} from '../../world/provingModes.data';
import { emptyAilmentRecord } from './values';

export function spawnTargetsForMode(mode: ProvingMode, center: ProvingVec2): ProvingTarget[] {
  const spec = PROVING_MODE_SPECS[mode];
  return spec.offsets.map((offset, index) => ({
    id: `proving-${mode}-${index}`,
    entityId: 1000 + index,
    index,
    mode,
    elite: spec.elite,
    x: round2(center.x + offset.x),
    z: round2(center.z + offset.z),
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    shield: spec.maxShield,
    maxShield: spec.maxShield,
    armor: spec.armor,
    damageReduction: spec.damageReduction,
    ailmentResistance: spec.ailmentResistance,
    staggerResist: spec.staggerResist,
    hitFlashSteps: 0,
    lastHitTick: -1,
    defeated: false,
    ailmentBuildup: emptyAilmentRecord(),
    ailmentActiveSteps: emptyAilmentRecord(),
    ailmentProcs: emptyAilmentRecord(),
  }));
}

export function isAnyTargetDirty(bay: ProvingBayState): boolean {
  for (const target of bay.targets) {
    if (target.hp < target.maxHp || target.shield < target.maxShield || target.defeated) {
      return true;
    }
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentBuildup[ailment] > 0 || target.ailmentActiveSteps[ailment] > 0) {
        return true;
      }
    }
  }
  return false;
}

export function restoreTarget(target: ProvingTarget): void {
  target.hp = target.maxHp;
  target.shield = target.maxShield;
  target.hitFlashSteps = 0;
  target.defeated = false;
  for (const ailment of PROVING_AILMENTS) {
    target.ailmentBuildup[ailment] = 0;
    target.ailmentActiveSteps[ailment] = 0;
  }
}
