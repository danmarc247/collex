import { activeSector } from '../../content/registry';
import { awardOutpostStanding, isOutpostUnlocked, OUTPOST_TRADE_STANDING_GAIN } from '../../economy';
import { isItemOrSocketLocked, removeItem } from '../../items';
import type { Command } from '../../world/actions';
import { Health, Position } from '../../world/traits';
import { deployFinale, deployZoneFromGate, mayTravelToHub } from '../campaignGate';
import { leaveSector, loadLevel, requireSector2Ops, resolveHubDepth } from '../flowState';
import { emit, inventory, must, run, type SimInternal } from '../internal';
import { spawnDrops } from '../loot';
import { outpostCommand } from '../outpostCommands';
import { injectStim, stimHelps } from '../playerRecovery';
import { PROVING_MODES, setProvingMode } from '../provingBay';
import { preserveTrainingStim } from '../provingBay/playerSafety';
import { onTrainingLoan } from '../provingBay/trials/loan';
import { endTrial, startTrial } from '../provingBay/trials/session';
import { choosePartner } from '../relayPartners';
import { respawn, travel } from './travel';

/** Commands the economy does not own. Returns true when handled here. */
export function simCommand(sim: SimInternal, cmd: Command): boolean {
  switch (cmd.type) {
    case 'useStim': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe || run(sim.world).flow !== 'playing') return true;
      if (inv.stims <= 0 && !onTrainingLoan(sim)) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'No stimpacks remaining.' });
        return true;
      }
      const h = must(pe.get(Health));
      if (h.hp <= 0) return true;
      if (!stimHelps(sim)) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Integrity already at 100%.' });
        return true;
      }
      if (!preserveTrainingStim(sim)) inv.stims--;
      injectStim(sim);
      return true;
    }
    case 'drop': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe) return true;
      const existing = inv.items.find((it) => it.id === cmd.itemId);
      if (isItemOrSocketLocked(existing)) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before dropping.' });
        return true;
      }
      const item = removeItem(inv, cmd.itemId);
      if (!item) return true;
      const p = must(pe.get(Position));
      const [e] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      if (e) sim.noPickup.add(e);
      return true;
    }
    case 'travel':
      travel(sim, cmd.to, cmd.depth);
      return true;
    case 'respawn':
      respawn(sim);
      return true;
    case 'proving_mode':
      if (sim.provingBay) {
        const bay = sim.provingBay;
        const mode =
          cmd.mode === 'cycle'
            ? (PROVING_MODES[(PROVING_MODES.indexOf(bay.mode) + 1) % PROVING_MODES.length] ??
              PROVING_MODES[0])
            : cmd.mode;
        setProvingMode(bay, mode, sim.events);
      }
      return true;
    case 'proving_trial':
      if (cmd.action === 'start') startTrial(sim);
      else endTrial(sim);
      return true;
    case 'choose_partner':
      choosePartner(sim, cmd.operator);
      return true;
    case 'deploy_sector1_zone': {
      const r = run(sim.world);
      if (r.scene === 'hub' && r.depth === 0) deployZoneFromGate(sim, cmd.zoneId);
      return true;
    }
    case 'deploy_sector2_zone': {
      const r = run(sim.world);
      if (r.scene === 'hub' && r.depth === 1) {
        deployZoneFromGate(sim, cmd.zoneId);
      }
      return true;
    }
    case 'deploy_zone':
      deployZoneFromGate(sim, cmd.zoneId, cmd.contract);
      return true;
    case 'deploy_finale':
      deployFinale(sim, cmd);
      return true;
    case 'travel_hub': {
      const r = run(sim.world);
      if (r.flow !== 'playing') return true;
      if (!mayTravelToHub(sim, cmd.hubId)) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      activeSector(sim)?.travel?.checkpoint(sim);
      if (r.scene !== 'hub') {
        leaveSector(sim, false);
      }
      if (sim.act2Hazards) {
        requireSector2Ops().resetAct2HazardExposure(sim);
      }
      loadLevel(sim, 'hub', resolveHubDepth(cmd.hubId, 0));
      return true;
    }
    case 'outpost2_upgrade_restock': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const res = requireSector2Ops().upgradeOutpost2RestockTier(sim, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', OUTPOST_TRADE_STANDING_GAIN, 'trade');
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'restock_tier',
          tier: res.restockTier,
        });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_buy_consumable': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const res = requireSector2Ops().purchaseOutpost2Consumable(sim, cmd.itemId, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 15, 'trade');
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'restock' });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_repair': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const pe = sim.player;
      const h = pe ? must(pe.get(Health)) : null;
      const shield = sim.act2Hazards.hub.heatShield;
      const hpDeficit = h ? Math.max(0, h.max - h.hp) : 0;
      const shieldDeficit = shield.active ? Math.max(0, shield.maxShieldCharge - shield.shieldCharge) : 0;
      const thermalDeficit =
        sim.act2Hazards.thermalMeter > 0 ? Math.ceil(sim.act2Hazards.thermalMeter / 10) : 0;
      const repairDeficit = Math.ceil(hpDeficit + shieldDeficit + thermalDeficit);
      const res = requireSector2Ops().repairAtOutpost2Station(sim, repairDeficit, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        if (pe && h) {
          pe.set(Health, { hp: h.max, max: h.max });
        }
        if (shield.active) {
          shield.shieldCharge = shield.maxShieldCharge;
        }
        sim.act2Hazards.thermalMeter = 0;
        sim.act2Hazards.overheated = false;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 15, 'trade');
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'repair' });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_calibrate_shield': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied', tier: cmd.tier });
        return true;
      }
      const inv = inventory(sim.world);
      const res = requireSector2Ops().calibrateOutpost2HeatShield(sim, cmd.tier, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 20, 'supply');
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'heat_shield',
          tier: cmd.tier,
        });
      } else {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          tier: cmd.tier,
        });
      }
      return true;
    }
    default:
      return outpostCommand(sim, cmd);
  }
}
