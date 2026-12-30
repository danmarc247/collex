import { createRng, deriveSeed } from '../core';
import { affixPool } from './affixes';
import { BASE_BY_ID } from './bases';
import { artifactAffixes, normalRange } from './gearBudget';
import { ensureGearAction, grantTierRole, imbueArtifact, makeAffix, scaledBaseStats } from './generate';
import { recomputeValue } from './stats';
import type { Item } from './types';
import { settleWorkshop } from './workshopRules';

/** Apply the current budget to old stock, stash, bag and equipment without consuming live rolls. */
export function upgradeGear(item: Item): Item {
  const base = BASE_BY_ID.get(item.base);
  if (!base || item.kind !== base.kind) return item;
  const [lower, upper] = normalRange(item.tier, item.level);
  const used = Number(!!item.overclock && item.tier >= 2 && item.tier <= 4);
  const min = lower - used;
  const max = upper - used;
  const oldArmor = base.kind !== 'weapon' && Object.keys(item.stats).length > 1;
  const wrongShape =
    item.tier === 6
      ? item.affixes.length !== 2 ||
        item.effects.length > 0 ||
        !!(item.overclock || item.skillChange || item.drawback || item.workshop || item.reserveAction) ||
        artifactAffixes(base.id, item.level).some((fixed, index) => {
          const saved = item.affixes[index];
          return (
            !saved?.paradox ||
            saved.id !== fixed.id ||
            saved.stat !== fixed.stat ||
            saved.value !== fixed.value
          );
        })
      : item.affixes.length > max || item.affixes.length < min;
  if (
    !oldArmor &&
    !wrongShape &&
    !(item.tier === 5 && !item.skillChange) &&
    !((item.tier === 1 || item.tier === 5) && item.effects.length) &&
    !((item.tier === 1 || item.tier === 5) && item.overclock) &&
    !(item.tier === 6 && item.sockets && !item.sockets.lens && !item.sockets.cue)
  )
    return item;
  item.stats = scaledBaseStats(base, item.level, item.tier);
  if (item.tier === 6) {
    imbueArtifact(item);
  } else {
    item.affixes = item.affixes.slice(0, max);
    const rng = createRng(deriveSeed(item.id, 'upgrade-gear'));
    while (item.affixes.length < min) {
      const available = affixPool(base.kind, base.weaponClass, item.tier).filter(
        (d) => !item.affixes.some((a) => a.id === d.id),
      );
      item.affixes.push(makeAffix(rng, rng.pick(available), item.level));
    }
    if (item.tier === 1 || item.tier === 5) {
      delete item.overclock;
      item.effects = [];
    }
    if (item.tier === 5 && !item.skillChange) {
      ensureGearAction(item, base);
      grantTierRole(item);
    }
    settleWorkshop(item);
  }
  recomputeValue(item);
  return item;
}
