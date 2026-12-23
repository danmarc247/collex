import type { SceneId } from '../../actions';
import { Drop, Health, Player, Run } from '../../traits';
import { settleDeath } from '../deathPenalty';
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
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
  resolveHubIdForDepth,
  resumePrologue,
  SECTORS,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from '../flowState';
import {
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  extractSector1Zone,
  extractSector2Zone,
  extractSector3Zone,
} from '../flowZone';
import { must, run, type SimInternal } from '../internal';
import { exitLateFloor, lateHubDepth } from '../lateSectorFlow';
import { inActivePrologue } from '../prologueStep';
import { canTravelToHub, OUTPOST_2_HUB_ID, saveFloorCheckpoint } from '../sectorProgress';
import { cancelActiveSkill, getSkillLoadout } from '../skills';
import { getPassiveSkillsState, resetPassiveTransientState } from '../survivalPassives';

export function exitTravel(sim: SimInternal): boolean {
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

/** Command respawn: back to the hub with full health. The death itself is booked already. */
export function respawn(sim: SimInternal): boolean {
  if (run(sim.world).flow !== 'dead') return false;
  settleDeath(sim);
  for (const drop of sim.world.query(Drop)) drop.destroy();
  const r = run(sim.world);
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
    s1.dirty = true;
    s1.activeZoneId = null;
    s1.descent = null;
    s1.bossEntity = null;
  }
  if (s2?.activeZoneId) {
    s2.dirty = true;
    s2.activeZoneId = null;
    s2.descent = null;
    s2.zoneLevel = null;
    s2.bossLevel = null;
    s2.bossEntity = null;
  }
  if (s3?.activeZoneId) {
    s3.dirty = true;
    s3.activeZoneId = null;
    s3.descent = null;
    s3.zoneLevel = null;
    s3.bossLevel = null;
    s3.bossEntity = null;
  }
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
