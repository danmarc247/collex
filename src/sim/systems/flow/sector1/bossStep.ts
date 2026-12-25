import type { Entity } from 'koota';
import { TILESET_ECOLOGIES } from '../../../enemies';
import { Clock, Enemy, Health, Position, Run } from '../../../world/traits';
import { registerLiveBoss } from '../../bossChoreography';
import { payBossClearance } from '../../bossPayout';
import { spawnEnemy } from '../../combat';
import {
  getCachedWalkableTiles,
  liveSector1States,
  recordLoreId,
  sceneLevel,
  setSector1Progress,
} from '../../flowState';
import { emit, must, run, type SimInternal } from '../../internal';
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
  const playerPos = { x: pPos.x, z: pPos.z };
  const walkableTiles = getCachedWalkableTiles(sim);

  const prevBossState = descent.activeClearance.bossState;
  const newlyDefeatedIds: (number | string)[] = [];
  for (const h of descent.activeClearance.hostiles) {
    if (!h.alive) continue;
    const entity = h.id as Entity;
    const alive = sim.world.has(entity) && entity.has(Enemy) && (entity.get(Health)?.hp ?? 0) > 0;
    if (!alive) {
      newlyDefeatedIds.push(h.id);
    } else {
      const ep = entity.get(Position);
      if (ep) {
        h.x = ep.x;
        h.z = ep.z;
      }
    }
  }

  const stepEvents: SectorFloorDescentEvent[] = [];
  for (const id of newlyDefeatedIds) {
    const evs = onFloorHostileDefeated(descent, id, playerPos, walkableTiles);
    for (const ev of evs) stepEvents.push(ev);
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
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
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
    const bossAlive =
      sim.world.has(s1.bossEntity) && s1.bossEntity.has(Enemy) && (s1.bossEntity.get(Health)?.hp ?? 0) > 0;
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
  const isFinalFloor = descent.currentFloor === descent.totalFloors;
  const shouldExitOpen = isFinalFloor ? descent.extractionGateOpen : descent.descentGateOpen;
  if (rr.exitOpen !== shouldExitOpen) {
    rr.exitOpen = shouldExitOpen;
    sim.world.set(Run, rr);
    if (shouldExitOpen) {
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}
