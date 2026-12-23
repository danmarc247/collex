import type { Command } from '../../actions';
import {
  awardOutpostStanding,
  executeOutpostRecipe,
  isOutpostUnlocked,
  OUTPOST_TRADE_STANDING_GAIN,
  restock,
  restockContext,
  restockPrice,
  triggerOutpostRestock,
} from '../../economy';
import { reforgeAtFoundry } from '../../economy/reforgeCeiling';
import { MAX_STIMS, removeItem } from '../../items';
import { Health, Position } from '../../traits';
import { deployFinale, deployZoneFromGate, mayTravelToHub } from '../campaignGate';
import {
  ensureSector1State,
  ensureSector2State,
  ensureSector3State,
  leaveSector,
  loadLevel,
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
  restockLevel,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
  vendorStock,
} from '../flowState';
import { deploySector1Zone, deploySector2Zone } from '../flowZone';
import { emit, inventory, must, run, type SimInternal } from '../internal';
import { spawnDrops } from '../loot';
import { outpost4Command } from '../outpostIVServices';
import { injectStim, stimHelps } from '../playerRecovery';
import { PROVING_MODES, setProvingMode } from '../provingBay';
import { preserveTrainingStim } from '../provingBay/playerSafety';
import { saveFloorCheckpoint } from '../sectorProgress';
import { respawn, travel } from './travel';

/** Commands the economy does not own. Returns true when handled here. */
export function simCommand(sim: SimInternal, cmd: Command): boolean {
  switch (cmd.type) {
    case 'useStim': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe || run(sim.world).flow !== 'playing') return true;
      if (inv.stims <= 0) {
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
      if (existing?.locked === true) {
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
    case 'deploy_sector1_zone': {
      const r = run(sim.world);
      if (r.scene === 'hub' && r.depth === 0) deploySector1Zone(sim, cmd.zoneId);
      return true;
    }
    case 'deploy_sector2_zone': {
      const r = run(sim.world);
      if (r.scene === 'hub' && r.depth === 1) {
        deploySector2Zone(sim, cmd.zoneId, { floorIndex: cmd.floorIndex });
      }
      return true;
    }
    case 'deploy_zone':
      deployZoneFromGate(sim, cmd.zoneId);
      return true;
    case 'deploy_finale':
      deployFinale(sim, cmd);
      return true;
    case 'travel_hub': {
      const r = run(sim.world);
      if (r.flow !== 'playing') return true;
      const s1 = ensureSector1State(sim);
      const s2 = ensureSector2State(sim);
      const s3 = ensureSector3State(sim);
      const ops2 = requireSector2Ops();
      if (!mayTravelToHub(sim, cmd.hubId)) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      if (s1.activeZoneId && s1.descent) {
        setSector1Progress(
          sim,
          s1,
          saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor),
        );
        s1.dirty = true;
        s1.activeZoneId = null;
        s1.descent = null;
        s1.bossEntity = null;
        s1.lastDescentEvents = [];
      }
      if (s2.activeZoneId && s2.descent) {
        setSector2Progress(
          sim,
          s2,
          ops2.saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
        );
        s2.dirty = true;
        s2.activeZoneId = null;
        s2.descent = null;
        s2.zoneLevel = null;
        s2.bossLevel = null;
        s2.bossEntity = null;
        s2.lastDescentEvents = [];
      }
      if (s3.activeZoneId && s3.descent) {
        setSector3Progress(
          sim,
          s3,
          requireSector3Ops().saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
        );
        s3.dirty = true;
        s3.activeZoneId = null;
        s3.descent = null;
        s3.zoneLevel = null;
        s3.bossLevel = null;
        s3.bossEntity = null;
        s3.lastDescentEvents = [];
      }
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
        if (res.isStim) {
          inv.stims = Math.min(MAX_STIMS, inv.stims + 1);
        }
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
    case 'outpost_craft': {
      const r = run(sim.world);
      if (
        cmd.hubId !== 'hub_foundry' ||
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          recipeId: cmd.recipeId,
        });
        return true;
      }
      const inv = inventory(sim.world);
      let anyOk = false;
      if (cmd.recipeId === 'foundry_scrip_to_tape') {
        anyOk = executeOutpostRecipe(
          sim.outpostServices,
          inv,
          'hub_foundry',
          { recipeId: 'foundry_scrip_to_tape' },
          r.level,
        ).ok;
      } else if (cmd.recipeId === 'foundry_smelt_gear') {
        const ids =
          cmd.itemIds && cmd.itemIds.length > 0 ? cmd.itemIds : cmd.itemId !== undefined ? [cmd.itemId] : [];
        for (const itemId of ids) {
          const res = executeOutpostRecipe(
            sim.outpostServices,
            inv,
            'hub_foundry',
            { recipeId: 'foundry_smelt_gear', itemId },
            r.level,
          );
          if (res.ok) anyOk = true;
        }
      } else if (cmd.recipeId === 'foundry_smelt_reforge' && cmd.itemId !== undefined) {
        anyOk = reforgeAtFoundry(sim.outpostServices, inv, cmd.itemId, r.level);
      }
      if (anyOk) sim.statsDirty = true;
      emit(sim, {
        type: 'outpost_service',
        hubId: 'hub_foundry',
        action: anyOk ? 'craft' : 'denied',
        recipeId: cmd.recipeId,
      });
      return true;
    }
    case 'outpost_restock': {
      const r = run(sim.world);
      if (
        cmd.hubId !== 'hub_foundry' ||
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const stock = vendorStock(sim);
      const inv = inventory(sim.world);
      const price = stock.restockPrice ?? restockPrice(restockLevel(sim));
      if (inv.currencies.scrip < price) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      inv.currencies.scrip -= price;
      triggerOutpostRestock(sim.outpostServices, 'hub_foundry');
      restock(sim.rng.loot, stock, inv, restockContext(r, restockLevel(sim)));
      emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'restock' });
      return true;
    }
    default:
      return outpost4Command(sim, cmd);
  }
}
