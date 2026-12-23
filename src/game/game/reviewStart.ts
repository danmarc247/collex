import { noActions } from '../../sim/actions';
import { hexToWorld } from '../../sim/hex';
import { addItem, equip, generateItem } from '../../sim/items';
import { rectCenter } from '../../sim/level/builder';
import { createRng } from '../../sim/rng';
import type { Sim } from '../../sim/sim';
import { step } from '../../sim/step';
import { setActiveChassisProfile } from '../../sim/systems/chassisProfiles';
import { readLateZoneHazards, setLateZoneHazards } from '../../sim/systems/lateZoneHazards';
import { Health, Inventory, Player, Position, PrevPosition } from '../../sim/traits';
import type { Review } from '../contracts/reviews';
import { jumpToZone } from '../deployZone';

export function prepareReview(sim: Sim, review: Review) {
  if ('zone' in review && !jumpToZone(sim, review.zone)) throw Error('Missing review zone');
  if ('look' in review && !jumpToZone(sim, review.look)) throw Error('Missing review tileset');
  const actions = noActions();
  if ('hazard' in review) {
    if (!jumpToZone(sim, review.hazard)) throw Error('Missing hazard zone');
    setLateZoneHazards(sim, true);
    actions.commands.push({ type: 'clear_enemies' });
  }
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
  // Zone 0 starts with no stims. The sandbox heal would grant a full stack.
  if (!('zone' in review)) actions.commands.push({ type: 'full_heal' });
  step(sim, actions);
  if (review.id === 'health') {
    const hero = sim.world.queryFirst(Player, Health);
    const health = hero?.get(Health);
    if (!hero || !health) throw Error('Missing review health');
    hero.set(Health, { ...health, hp: Math.ceil(health.max / 4) });
  }
  if ('room' in review) {
    const room = sim.level.rooms.find((r) => r.id === review.room);
    const hero = sim.world.queryFirst(Player, Position);
    if (!room || !hero) throw Error('Missing review chamber');
    const c = rectCenter(room);
    const at = hexToWorld(c.x, c.y);
    hero.set(Position, at);
    hero.set(PrevPosition, at);
  }
  if ('hazard' in review) {
    const hazard = readLateZoneHazards(sim)?.hazards[0];
    const hero = sim.world.queryFirst(Player, Position);
    if (!hazard || !hero) throw Error(`No review position in ${review.hazard}`);
    const at = { x: hazard.x, z: hazard.z };
    hero.set(Position, at);
    hero.set(PrevPosition, at);
  }
}
