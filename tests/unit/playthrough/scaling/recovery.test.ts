import { expect, test } from 'vitest';
import { Inventory, Run, VendorStock } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone } from '../../fixtures/campaignRun';
import { makeSim, must } from '../../sim/helpers';
import { ScriptedPlayer } from '../campaign/scriptedPlayer';
import { equipProfile } from './loadouts';

test.each([1, 30])('a broke level %i player can recover a weapon in Sector I', (level) => {
  const save = saveAt(0, { level, finaleBossDefeated: level === 30 });
  const sim = makeSim({ scene: 'hub', seed: 7, save });
  const bag = must(sim.world.get(Inventory));
  equipProfile(sim, level, 'rifle', 'empty', bag.equipped);
  bag.stims = 0;
  bag.currencies.scrip = 0;
  expect(sim.p.hasWeapon).toBe(false);
  deployZone(sim, 'corroded_noir');
  const p = new ScriptedPlayer(sim, 'rifle');
  for (let i = 0; i < 60 * 120 && !sim.p.hasWeapon && sim.world.get(Run)?.flow !== 'dead'; i++) {
    p.play();
    if (must(sim.world.get(Inventory)).currencies.scrip >= 100) break;
  }
  if (!sim.p.hasWeapon) {
    const dead = sim.world.get(Run)?.flow === 'dead';
    p.play((a) => (a.commands = [dead ? { type: 'respawn' } : { type: 'travel', to: 'hub' }]));
    expect(sim.world.get(Run)?.scene).toBe('hub');
    const station = must(sim.level.stations.find((s) => s.kind === 'merchant'));
    for (let i = 0; i < 3600; i++) if (p.walkTo(station.x, station.z, 1.2)) break;
    const stock = must(sim.world.get(VendorStock));
    const cash = must(sim.world.get(Inventory)).currencies.scrip;
    const index = stock.merchant.findIndex(
      (o) => o.item.kind === 'weapon' && o.currency === 'scrip' && o.price <= cash,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    p.play((a) => (a.commands = [{ type: 'buy', station: 'merchant', index }]));
    const itemId = must(sim.world.get(Inventory)?.items.find((item) => item.kind === 'weapon')).id;
    p.play((a) => (a.commands = [{ type: 'equip', itemId }]));
  }
  expect(sim.world.get(Inventory)?.equipped.weapon?.kind).toBe('weapon');
});
