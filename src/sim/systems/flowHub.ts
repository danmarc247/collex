import type { Actions, Command, SceneId } from '../actions';
import type {
  AuthorizeOutpost3ResultContract,
  AuthorizeOutpost4ResultContract,
  CampaignHubId,
  Sector2HubTravelCheckResultContract,
  Sector3HubTravelCheckResultContract,
  Sector3ProgressContract,
} from '../content/contracts';
import {
  awardOutpostStanding,
  executeOutpostRecipe,
  isOutpostUnlocked,
  OUTPOST_TRADE_STANDING_GAIN,
  restock,
  restockPrice,
  triggerOutpostRestock,
} from '../economy';
import { MAX_STIMS, removeItem } from '../items';
import type { Sim } from '../sim';
import { Clock, Health, Player, Position, Run } from '../traits';
import { PLAYER, STIM } from '../tuning';
import { deployFinale, deployZoneFromGate, isOutpostOpen } from './campaignGate';
import {
  advancePrologueEvent,
  ensureSector1State,
  ensureSector2State,
  ensureSector3State,
  hubSector,
  isOutpost2Open,
  leaveSector,
  liveSector1States,
  liveSector2States,
  liveSector3States,
  loadLevel,
  nextStop,
  recordLoreId,
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
  resolveHubIdForDepth,
  restockLevel,
  resumePrologue,
  SECTORS,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
  vendorStock,
} from './flowState';
import {
  deploySector1Zone,
  deploySector2Zone,
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  extractSector1Zone,
  extractSector2Zone,
  extractSector3Zone,
} from './flowZone';
import { emit, inventory, must, run, type SimInternal } from './internal';
import { exitLateFloor, lateHubDepth } from './lateSectorFlow';
import { spawnDrops } from './loot';
import { inActivePrologue } from './prologueStep';
import { setProvingMode } from './provingBay';
import {
  type AuthorizeOutpost2Result,
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  canTravelToHub,
  type HubTravelCheckResult,
  OUTPOST_2_HUB_ID,
  resetFloorCheckpointOnDeath,
  saveFloorCheckpoint,
  signOutpostTelemetrySeal,
} from './sectorProgress';
import { cancelActiveSkill, getSkillLoadout } from './skills';
import { getPassiveSkillsState, resetPassiveTransientState } from './survivalPassives';

function exitTravel(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.scene === 'hub' || !r.exitOpen || r.nearStation !== 'exit') return false;
  const s1 = liveSector1States.get(sim.world);
  if (s1?.activeZoneId && s1.descent) {
    if (s1.descent.currentFloor < s1.descent.totalFloors) {
      return descendSector1Floor(sim).ok;
    }
    if (s1.descent.extractionGateOpen) {
      return extractSector1Zone(sim).ok;
    }
    return false;
  }
  const s2 = liveSector2States.get(sim.world);
  if (s2?.activeZoneId && s2.descent) {
    if (s2.descent.currentFloor < s2.descent.totalFloors) {
      return descendSector2Floor(sim).ok;
    }
    if (s2.descent.extractionGateOpen) {
      return extractSector2Zone(sim).ok;
    }
    return false;
  }
  const s3 = liveSector3States.get(sim.world);
  if (s3?.activeZoneId && s3.descent) {
    if (s3.descent.currentFloor < s3.descent.totalFloors) {
      return descendSector3Floor(sim).ok;
    }
    if (s3.descent.extractionGateOpen) {
      return extractSector3Zone(sim).ok;
    }
    return false;
  }
  const late = exitLateFloor(sim);
  if (late !== null) return late;
  if (sim.prologue && !sim.prologue.prologueCompleted) {
    advancePrologueEvent(sim, { type: 'enter_hub' });
    loadLevel(sim, 'hub', 0);
    return true;
  }
  const to = nextStop(r.scene, r.depth);
  leaveSector(sim, true);
  const nextDepth = to.scene === 'hub' ? hubSector(run(sim.world)) : to.depth;
  loadLevel(sim, to.scene, nextDepth);
  return true;
}

/** Validates and performs a travel command. */
export function travel(sim: SimInternal, to: SceneId, depth?: number): boolean {
  const r = run(sim.world);
  if (r.flow !== 'playing') return false;
  if (to === 'hub') {
    // The only ways out of the prologue are its exit and Skip Tutorial.
    if (r.scene === 'hub' || inActivePrologue(sim)) return false;
    const s1 = liveSector1States.get(sim.world);
    const s2 = liveSector2States.get(sim.world);
    const s3 = liveSector3States.get(sim.world);
    if (depth !== undefined && depth > 0) {
      const targetHub = resolveHubIdForDepth(depth, OUTPOST_2_HUB_ID);
      if (depth >= 3) {
        const check3 = requireSector3Ops().canTravelToHub(ensureSector3State(sim).progress, targetHub);
        if (!check3.allowed) return false;
      } else if (depth >= 2) {
        const check2 = requireSector2Ops().canTravelToHub(ensureSector2State(sim).progress, targetHub);
        if (!check2.allowed) return false;
      } else {
        const check = canTravelToHub(ensureSector1State(sim).progress, targetHub);
        if (!check.allowed) return false;
      }
    }
    if (s1?.activeZoneId && s1.descent) {
      setSector1Progress(sim, s1, saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor));
      s1.dirty = true;
      s1.activeZoneId = null;
      s1.descent = null;
      s1.bossEntity = null;
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? 0);
      return true;
    }
    if (s2?.activeZoneId && s2.descent) {
      setSector2Progress(
        sim,
        s2,
        requireSector2Ops().saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
      );
      s2.dirty = true;
      s2.activeZoneId = null;
      s2.descent = null;
      s2.zoneLevel = null;
      s2.bossLevel = null;
      s2.bossEntity = null;
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? resolveHubDepth(OUTPOST_2_HUB_ID, 1));
      return true;
    }
    if (s3?.activeZoneId && s3.descent) {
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
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? resolveHubDepth(requireSector2Ops().outpost3HubId, 2));
      return true;
    }
    const homeDepth = lateHubDepth(sim) ?? hubSector(r);
    leaveSector(sim, false);
    loadLevel(sim, 'hub', depth ?? homeDepth);
    return true;
  }
  if (r.scene === 'hub') {
    if (r.nearStation !== 'gate' || !SECTORS.includes(to)) return false;
    // Sector II starts at Outpost II; from Outpost-04 it stays shut until the transit is open.
    if (to === 'foundry' && r.depth === 0 && !isOutpost2Open(sim)) return false;
    loadLevel(sim, to, to === 'stacks' ? Math.max(1, depth ?? 1) : 0);
    return true;
  }
  const n = nextStop(r.scene, r.depth);
  if (n.scene === to) return exitTravel(sim);
  return false;
}

/**
 * Level-gated death penalty curve:
 * - Unit Levels 1–19: 0% Scrip loss, 0% XP loss.
 * - Unit Levels 20–29: 10% Scrip loss (rounded down), 0% XP loss.
 * - Unit Level 30+: 10% Scrip loss + 5% current-level XP loss (clamped >= 0, never de-levels).
 */
export function computeDeathPenalty(
  unitLevel: number,
  currentScrip: number,
  currentXp: number,
): { scripLost: number; xpLost: number } {
  const safeLevel = Number.isFinite(unitLevel) ? Math.floor(unitLevel) : 1;
  const safeScrip = Number.isFinite(currentScrip) ? Math.max(0, Math.floor(currentScrip)) : 0;
  const safeXp = Number.isFinite(currentXp) ? Math.max(0, Math.floor(currentXp)) : 0;

  if (safeLevel < 20) {
    return { scripLost: 0, xpLost: 0 };
  }
  const scripLost = Math.min(safeScrip, Math.floor(safeScrip / 10));
  if (safeLevel < 30) {
    return { scripLost, xpLost: 0 };
  }
  const xpLost = Math.min(safeXp, Math.floor(safeXp / 20));
  return { scripLost, xpLost };
}

/** Command respawn: back to the hub with full health and the level-gated death penalty applied. */
export function respawn(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.flow !== 'dead') return false;
  const s1 = liveSector1States.get(sim.world);
  const s2 = liveSector2States.get(sim.world);
  const s3 = liveSector3States.get(sim.world);
  const lateDepth = lateHubDepth(sim);
  const respawnAtOutpost3 = Boolean(s3?.activeZoneId);
  const respawnAtOutpost2 = !respawnAtOutpost3 && Boolean(s2?.activeZoneId);
  const respawnAtOutpost1 =
    !respawnAtOutpost3 &&
    !respawnAtOutpost2 &&
    Boolean(s1?.activeZoneId || (s1?.dirty && !s1.progress.canAccessOutpost2));
  if (s1?.activeZoneId) {
    setSector1Progress(sim, s1, resetFloorCheckpointOnDeath(s1.progress, s1.activeZoneId));
    s1.dirty = true;
    s1.activeZoneId = null;
    s1.descent = null;
    s1.bossEntity = null;
  }
  if (s2?.activeZoneId) {
    setSector2Progress(
      sim,
      s2,
      requireSector2Ops().resetFloorCheckpointOnDeath(s2.progress, s2.activeZoneId),
    );
    s2.dirty = true;
    s2.activeZoneId = null;
    s2.descent = null;
    s2.zoneLevel = null;
    s2.bossLevel = null;
    s2.bossEntity = null;
  }
  if (s3?.activeZoneId) {
    setSector3Progress(
      sim,
      s3,
      requireSector3Ops().resetFloorCheckpointOnDeath(s3.progress, s3.activeZoneId),
    );
    s3.dirty = true;
    s3.activeZoneId = null;
    s3.descent = null;
    s3.zoneLevel = null;
    s3.bossLevel = null;
    s3.bossEntity = null;
  }
  const inv = inventory(sim.world);
  const penalty = computeDeathPenalty(r.level, inv.currencies.scrip, r.xp);
  inv.currencies.scrip = Math.max(0, inv.currencies.scrip - penalty.scripLost);
  r.xp = Math.max(0, r.xp - penalty.xpLost);
  r.deaths++;
  r.flow = 'playing';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  P.state = 'idle';
  P.stateSteps = 0;
  P.energy = P.energyMax;
  P.staticDebt = 0;
  pe.set(Player, P);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  resetPassiveTransientState(getPassiveSkillsState(sim));
  cancelActiveSkill(getSkillLoadout(sim));
  if (sim.act2Hazards) {
    requireSector2Ops().resetAct2HazardExposure(sim);
  }
  if (inActivePrologue(sim)) {
    resumePrologue(sim);
    return true;
  }
  loadLevel(
    sim,
    'hub',
    lateDepth ??
      (respawnAtOutpost3
        ? resolveHubDepth(requireSector2Ops().outpost3HubId, 2)
        : respawnAtOutpost2
          ? resolveHubDepth(OUTPOST_2_HUB_ID, 1)
          : respawnAtOutpost1
            ? 0
            : hubSector(run(sim.world))),
  );
  return true;
}

/** Station proximity: nearest station within range. */
export function updateNear(sim: SimInternal): void {
  const r = run(sim.world);
  let kind: typeof r.nearStation = '';
  let index = -1;
  const pe = sim.player;
  if (pe) {
    const p = must(pe.get(Position));
    let best: number = PLAYER.stationRange;
    sim.level.stations.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d <= best) {
        best = d;
        kind = s.kind;
        index = i;
      }
    });
  }
  if (kind !== r.nearStation || index !== r.nearStationIndex) {
    r.nearStation = kind;
    r.nearStationIndex = index;
    sim.world.set(Run, r);
  }
}

/** Interact: the open exit leads onward. Vendors are opened by the HUD. */
export function interactStep(sim: SimInternal, actions: Actions): void {
  if (!actions.interact) return;
  updateNear(sim);
  exitTravel(sim);
}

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
      if (h.hp >= h.max) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Integrity already at 100%.' });
        return true;
      }
      inv.stims--;
      const totalHeal = h.max * STIM.healShare;
      const instantHeal = totalHeal * 0.35;
      pe.set(Health, { hp: Math.min(h.max, h.hp + instantHeal), max: h.max });
      sim.p.stimSteps = STIM.steps;
      sim.p.stimPerStep = (totalHeal - instantHeal) / STIM.steps;
      emit(sim, { type: 'stim' });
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
        setProvingMode(sim.provingBay, cmd.mode, sim.events);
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
      const targetDepth = resolveHubDepth(cmd.hubId, 0);
      let allowed = false;
      if (cmd.hubId === 'projection_sanctuary') {
        allowed = true;
      } else if (cmd.hubId === 'hub_foundry') {
        allowed =
          isOutpost2Open(sim) ||
          r.scene === 'foundry' ||
          (r.scene === 'hub' && r.depth >= 1) ||
          Boolean(s2.activeZoneId);
      } else if (cmd.hubId === 'hub_gallery') {
        allowed =
          ops2.canTravelToHub(s2.progress, 'hub_gallery').allowed ||
          r.outpost >= 2 ||
          (r.scene === 'hub' && r.depth >= 2) ||
          Boolean(s3.activeZoneId);
      } else {
        allowed = isOutpostOpen(sim, targetDepth);
      }
      if (!allowed) {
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
      loadLevel(sim, 'hub', targetDepth);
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
        anyOk = executeOutpostRecipe(
          sim.outpostServices,
          inv,
          'hub_foundry',
          { recipeId: 'foundry_smelt_reforge', itemId: cmd.itemId },
          r.level,
        ).ok;
      }
      if (anyOk) {
        sim.statsDirty = true;
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'craft',
          recipeId: cmd.recipeId,
        });
      } else {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          recipeId: cmd.recipeId,
        });
      }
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
      restock(sim.rng.loot, stock, inv, {
        level: restockLevel(sim),
        deaths: r.deaths,
      });
      emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'restock' });
      return true;
    }
    default:
      return false;
  }
}

/** Records Vesper Kroll's Sector 01 transit authorization on `sim`. */
export function authorizeSector1KrollTransit(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = authorizeKrollTransit(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Records completion of the Final Outpost-04 Telemetry Seal on `sim`. */
export function signSector1TelemetrySeal(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = signOutpostTelemetrySeal(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Applies pre-exit Outpost II authorization flags on `sim` (optionally recording a lore log ID). */
export function authorizeSector1Outpost2Exit(
  sim: Sim,
  options: {
    readonly krollTransitAuthorized?: boolean;
    readonly telemetrySealSigned?: boolean;
    readonly loreId?: string;
  } = {},
): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  if (options.loreId) {
    recordLoreId(s1, options.loreId);
  }
  const res = authorizeOutpost2Exit(s1.progress, {
    krollTransitAuthorized: options.krollTransitAuthorized,
    telemetrySealSigned: options.telemetrySealSigned,
    tick,
  });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/**
 * Completes the pre-exit briefing / `log-sector-07` authorization, transitioning Outpost II
 * from `'awaiting_exit_lore'` to `'authorized_open'` once all 3 Sector 1 zones are cleared.
 */
export function completeSector1PreExitBriefing(sim: Sim, loreId = 'log-sector-07'): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  recordLoreId(s1, loreId);
  const res = authorizeSector1Outpost2Exit(sim, { loreId });
  if (res.authorized) {
    recordLoreId(s1, 'log-sector-06');
  }
  return res;
}

/** Checks whether Outpost II (`hub_foundry`) is currently unlocked for transit. */
export function canTravelToOutpost2(sim: Sim): HubTravelCheckResult {
  return canTravelToHub(ensureSector1State(sim).progress, OUTPOST_2_HUB_ID);
}

/** Attempts to travel to a hub (`projection_sanctuary`, `hub_foundry`, etc.) enforcing `canTravelToHub`. */
export function travelToSectorHub(sim: Sim, hubId: CampaignHubId | string): HubTravelCheckResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const check = canTravelToHub(s1.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s1.activeZoneId && s1.descent) {
    setSector1Progress(s, s1, saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor));
    s1.dirty = true;
  }
  s1.activeZoneId = null;
  s1.descent = null;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 0);
  loadLevel(s, 'hub', targetDepth);
  return check;
}

/** Records Outpost II Sector 02 transit authorization sign-off on `sim`. */
export function authorizeSector2FoundryTransit(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeFoundryTransit(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Records completion of the Outpost II Foundry Telemetry Seal on `sim`. */
export function signSector2FoundryTelemetrySeal(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().signFoundryTelemetrySeal(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Applies pre-exit Outpost III authorization flags on `sim`. */
export function authorizeSector2Outpost3Exit(
  sim: Sim,
  options: {
    readonly foundryTransitAuthorized?: boolean;
    readonly foundryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeOutpost3Exit(s2.progress, {
    foundryTransitAuthorized: options.foundryTransitAuthorized,
    foundryTelemetrySealSigned: options.foundryTelemetrySealSigned,
    tick,
  });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Completes the Outpost II pre-exit briefing, transitioning Outpost III to `'authorized_open'` once all 3 Sector 2 zones clear. */
export function completeSector2PreExitBriefing(sim: Sim): AuthorizeOutpost3ResultContract {
  return authorizeSector2Outpost3Exit(sim);
}

/** Checks whether Outpost III (`hub_gallery`) is currently unlocked for transit. */
export function canTravelToOutpost3(sim: Sim): Sector2HubTravelCheckResultContract {
  const ops2 = requireSector2Ops();
  return ops2.canTravelToHub(ensureSector2State(sim).progress, ops2.outpost3HubId);
}

/** Attempts to travel from Sector 2 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, etc.). */
export function travelToSector2Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector2HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const ops2 = requireSector2Ops();
  const check = ops2.canTravelToHub(s2.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s2.activeZoneId && s2.descent) {
    setSector2Progress(
      s,
      s2,
      ops2.saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
    );
    s2.dirty = true;
  }
  s2.activeZoneId = null;
  s2.descent = null;
  s2.zoneLevel = null;
  s2.bossLevel = null;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];

  if (s.act2Hazards) {
    requireSector2Ops().resetAct2HazardExposure(s);
  }
  const targetDepth = resolveHubDepth(hubId, 1);
  loadLevel(s, 'hub', targetDepth);
  return check;
}

/** Authorizes Outpost III (`hub_gallery`) entry on `sim`'s Sector 3 progression, unlocking `bloom_gallery`. */
export function authorizeSector3Outpost3(sim: Sim): Sector3ProgressContract {
  const s3 = ensureSector3State(sim);
  const next = requireSector3Ops().authorizeOutpost3(s3.progress);
  if (next !== s3.progress) {
    setSector3Progress(sim, s3, next);
    s3.dirty = true;
  }
  return s3.progress;
}

/** Records Outpost III Sector 03 transit authorization sign-off on `sim`. */
export function authorizeSector3GalleryTransit(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeGalleryTransit(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Records completion of the Outpost III Optic Telemetry Seal on `sim`. */
export function signSector3GalleryTelemetrySeal(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().signGalleryTelemetrySeal(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Applies pre-exit Outpost IV authorization flags on `sim`. */
export function authorizeSector3Outpost4Exit(
  sim: Sim,
  options: {
    readonly galleryTransitAuthorized?: boolean;
    readonly galleryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeOutpost4Exit(s3.progress, {
    galleryTransitAuthorized: options.galleryTransitAuthorized,
    galleryTelemetrySealSigned: options.galleryTelemetrySealSigned,
    tick,
  });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Completes the Outpost III pre-exit briefing, transitioning Outpost IV to `'authorized_open'` once all 3 Sector 3 zones clear. */
export function completeSector3PreExitBriefing(sim: Sim): AuthorizeOutpost4ResultContract {
  return authorizeSector3Outpost4Exit(sim);
}

/** Checks whether Outpost IV (`hub_bleach`) is currently unlocked for transit. */
export function canTravelToOutpost4(sim: Sim): Sector3HubTravelCheckResultContract {
  const ops3 = requireSector3Ops();
  return ops3.canTravelToHub(ensureSector3State(sim).progress, ops3.outpost4HubId);
}

/** Attempts to travel from Sector 3 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, etc.). */
export function travelToSector3Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector3HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const ops3 = requireSector3Ops();
  const check = ops3.canTravelToHub(s3.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s3.activeZoneId && s3.descent) {
    setSector3Progress(
      s,
      s3,
      ops3.saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
    );
    s3.dirty = true;
  }
  s3.activeZoneId = null;
  s3.descent = null;
  s3.zoneLevel = null;
  s3.bossLevel = null;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 2);
  loadLevel(s, 'hub', targetDepth);
  return check;
}
