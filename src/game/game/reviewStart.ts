import { noActions } from '../../sim/actions';
import { addItem, equip, generateItem } from '../../sim/items';
import { createRng } from '../../sim/rng';
import type { Sim } from '../../sim/sim';
import { step } from '../../sim/step';
import { setActiveChassisProfile } from '../../sim/systems/chassisProfiles';
import { Inventory } from '../../sim/traits';
import type { Review } from '../contracts/reviews';
import { jumpToZone } from '../deployZone';

export function prepareReview(sim: Sim, review: Review) {
  if ('zone' in review && !jumpToZone(sim, review.zone)) throw Error('Missing review zone');
  const actions = noActions();
  if ('profile' in review) setActiveChassisProfile(sim, review.profile);
  if ('profile' in review || review.scene === 'foundry') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    const rng = createRng(review.seed);
    for (const kind of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
      const item = generateItem(rng, inv, { kind, level: review.level, tier: 2 });
      addItem(inv, item);
      equip(inv, item.id);
    }
  }
  if (review.level > 1) actions.commands.push({ type: 'level_up', levels: review.level - 1 });
  if (review.weapon !== 'halberd')
    actions.commands.push({ type: 'spawn_item', tier: 2, weaponClass: review.weapon, equip: true });
  actions.commands.push({ type: 'full_heal' });
  step(sim, actions);
}
