import { type Entity, getStore } from 'koota';
import { TILESET_ECOLOGIES } from '../../../enemies';
import { Clock, Enemy, Health, Position, Run } from '../../../world/traits';
import { registerLiveBoss } from '../../bossChoreography';
import { payBossClearance } from '../../bossPayout';
import { openClearanceGate } from '../../clearanceGate';
import { spawnEnemy } from '../../combat';
import {
  getCachedWalkableTiles,
  liveSector1States,
  recordLoreId,
  sceneLevel,
  setSector1Progress,
} from '../../flowState';
import { must, run, type SimInternal } from '../../internal';
import {
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  type SectorFloorDescentEvent,
  stepSectorFloorDescent,
} from '../../sectorFloorDescent';
import {
  resetFloorCheckpointOnDeath,
  SECTOR1_ZONE_CLEAR_LORE,
  syncZoneFromSectorClearance,
} from '../../sectorProgress';

/**
 * Advances live Sector 1 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector1Step(sim: SimInternal): void {
  const s1 = liveSector1States.get(sim.world);
  if (!s1?.activeZoneId || !s1.descent) {
    return;
  }

  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = resetFloorCheckpointOnDeath(s1.progress, s1.activeZoneId);
    if (resetProgress !== s1.progress) {
      setSector1Progress(sim, s1, resetProgress);
      s1.dirty = true;
    }
    return;
  }

  const descent = s1.descent;
  const zoneId = s1.activeZoneId;
  const clock = must(sim.world.get(Clock));
  const pe = sim.player;
  const pPos = pe ? must(pe.get(Position)) : sim.level.start;
  const isFinalFloor = descent.currentFloor === descent.totalFloors;

  const prevBossState = descent.activeClearance.bossState;
  const hostiles = descent.activeClearance.hostiles;
  // Straggler radar pings only read h.x/h.z when remaining hostiles drop to <= 5; skip position copies earlier.
  const syncPositions = descent.activeClearance.remainingHostiles <= 15;
  let newlyDefeatedIds: (number | string)[] | null = null;
  let healthStore: ReturnType<typeof getStore<typeof Health>> | null = null;
  let posStore: ReturnType<typeof getStore<typeof Position>> | null = null;
  for (let i = 0; i < hostiles.length; i++) {
    const h = hostiles[i];
    if (!h?.alive) continue;
    const entity = h.id as Entity;
    if (!sim.world.has(entity) || !entity.has(Enemy) || !entity.has(Health)) {
      if (!newlyDefeatedIds) newlyDefeatedIds = [h.id];
      else newlyDefeatedIds.push(h.id);
      continue;
    }
    healthStore ??= getStore(sim.world, Health);
    const row = (entity as number) & 0xfffff;
    if ((healthStore.hp[row] as number) <= 0) {
      if (!newlyDefeatedIds) newlyDefeatedIds = [h.id];
      else newlyDefeatedIds.push(h.id);
      continue;
    }
    if (syncPositions && entity.has(Position)) {
      posStore ??= getStore(sim.world, Position);
      h.x = posStore.x[row] as number;
      h.z = posStore.z[row] as number;
    }
  }

  const stepEvents: SectorFloorDescentEvent[] = [];
  if (newlyDefeatedIds) {
    if (!syncPositions && descent.activeClearance.remainingHostiles - newlyDefeatedIds.length <= 5) {
      posStore ??= getStore(sim.world, Position);
      for (let i = 0; i < hostiles.length; i++) {
        const h = hostiles[i];
        if (!h?.alive) continue;
        const entity = h.id as Entity;
        if (!sim.world.has(entity) || !entity.has(Position)) continue;
        const row = (entity as number) & 0xfffff;
        h.x = posStore.x[row] as number;
        h.z = posStore.z[row] as number;
      }
    }
    const playerPos = { x: pPos.x, z: pPos.z };
    for (let i = 0; i < newlyDefeatedIds.length; i++) {
      const tiles =
        isFinalFloor && descent.activeClearance.remainingHostiles <= 1
          ? getCachedWalkableTiles(sim)
          : undefined;
      const evs = onFloorHostileDefeated(descent, newlyDefeatedIds[i], playerPos, tiles);
      for (let j = 0; j < evs.length; j++) stepEvents.push(evs[j] as SectorFloorDescentEvent);
    }
  }

  const enteredTelegraphFromDefeat =
    prevBossState === 'dormant' && descent.activeClearance.bossState === 'telegraphing';
  if (enteredTelegraphFromDefeat) {
    descent.tick += 1;
    descent.activeClearance.tick += 1;
  } else {
    const evs = stepSectorFloorDescent(descent, 1);
    for (const ev of evs) stepEvents.push(ev);
  }

  if (descent.floorStatus === 'boss_active' && s1.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = sceneLevel('tenement') + descent.difficultyProfile.lootTierBonus;
    const angle = Math.atan2(pPos.x - spawnTile.x, pPos.z - spawnTile.z);
    s1.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: (bossSpec?.hpMult ?? 1) * descent.difficultyProfile.bossHpMultiplier,
      damageMult: descent.difficultyProfile.bossDamageMult,
      angle,
    });
    registerLiveBoss(sim, s1.bossEntity, { zoneId });
  }

  if (descent.floorStatus === 'boss_active' && s1.bossEntity !== null) {
    const be = s1.bossEntity;
    const bossAlive =
      sim.world.has(be) &&
      be.has(Enemy) &&
      be.has(Health) &&
      ((healthStore ?? getStore(sim.world, Health)).hp[(be as number) & 0xfffff] as number) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        payBossClearance(sim, payout, s1.bossEntity, descent.activeClearance.bossSpawnTile ?? sim.level.exit);
      }
      const syncRes = syncZoneFromSectorClearance(s1.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector1Progress(sim, s1, syncRes.state);
      s1.dirty = true;
      const clearLore = SECTOR1_ZONE_CLEAR_LORE[zoneId];
      if (clearLore) {
        recordLoreId(s1, clearLore);
      }
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s1.lastDescentEvents = stepEvents;

  const rr = run(sim.world);
  const shouldExitOpen = isFinalFloor ? descent.extractionGateOpen : descent.descentGateOpen;
  if (rr.exitOpen !== shouldExitOpen) {
    rr.exitOpen = shouldExitOpen;
    sim.world.set(Run, rr);
    if (shouldExitOpen) {
      openClearanceGate(sim);
    }
  }
}
