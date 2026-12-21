import type { Entity } from 'koota';
import { registerSectorStepHandler } from '../content/registry';
import { TILESET_ECOLOGIES } from '../enemies/ecology';
import { Clock, Enemy, Health, Position, Run } from '../traits';
import { registerLiveBoss } from './bossChoreography';
import { spawnEnemy } from './combat';
import {
  getCachedWalkableTiles,
  liveSector1States,
  liveSector2States,
  liveSector3States,
  recordLoreId,
  requireSector2Ops,
  requireSector3Ops,
  sceneLevel,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from './flowState';
import { emit, inventory, must, run, type SimInternal } from './internal';
import {
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  type SectorFloorDescentEvent,
  stepSectorFloorDescent,
} from './sectorFloorDescent';
import { resetFloorCheckpointOnDeath, syncZoneFromSectorClearance } from './sectorProgress';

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
    const bossLevel = sceneLevel('tenement', descent.currentFloor) + descent.difficultyProfile.lootTierBonus;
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
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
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
      if (zoneId === 'cyanotype_vault') {
        recordLoreId(s1, 'log-sector-07');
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

/**
 * Advances live Sector 2 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector2Step(sim: SimInternal): void {
  const s2 = liveSector2States.get(sim.world);
  if (!s2?.activeZoneId || !s2.descent) {
    return;
  }

  const ops2 = requireSector2Ops();
  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = ops2.resetFloorCheckpointOnDeath(s2.progress, s2.activeZoneId);
    if (resetProgress !== s2.progress) {
      setSector2Progress(sim, s2, resetProgress);
      s2.dirty = true;
    }
    if (sim.act2Hazards) {
      ops2.resetAct2HazardExposure(sim);
    }
    return;
  }

  const descent = s2.descent;
  const zoneId = s2.activeZoneId;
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

  if (descent.floorStatus === 'boss_active' && s2.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = s2.bossLevel ?? ops2.resolveBossLevel(zoneId);
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
    s2.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: (bossSpec?.hpMult ?? 1) * descent.difficultyProfile.bossHpMultiplier,
      damageMult: descent.difficultyProfile.bossDamageMult,
      angle,
    });
    sim.sector2EntityMeta ??= {};
    sim.sector2EntityMeta[s2.bossEntity as number] = ops2.buildBossMetadata(
      zoneId,
      s2.bossEntity as number,
      bossLevel,
    );
  }

  if (descent.floorStatus === 'boss_active' && s2.bossEntity !== null) {
    const bossAlive =
      sim.world.has(s2.bossEntity) && s2.bossEntity.has(Enemy) && (s2.bossEntity.get(Health)?.hp ?? 0) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
      }
      const syncRes = ops2.syncZoneFromSectorClearance(s2.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector2Progress(sim, s2, syncRes.state);
      s2.dirty = true;
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s2.lastDescentEvents = stepEvents;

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

/**
 * Advances live Sector 3 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector3Step(sim: SimInternal): void {
  const s3 = liveSector3States.get(sim.world);
  if (!s3?.activeZoneId || !s3.descent) return;

  const ops3 = requireSector3Ops();
  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = ops3.resetFloorCheckpointOnDeath(s3.progress, s3.activeZoneId);
    if (resetProgress !== s3.progress) {
      setSector3Progress(sim, s3, resetProgress);
      s3.dirty = true;
    }
    return;
  }

  const descent = s3.descent;
  const zoneId = s3.activeZoneId;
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

  if (descent.floorStatus === 'boss_active' && s3.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = s3.bossLevel ?? ops3.resolveBossLevel(zoneId);
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
    s3.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: (bossSpec?.hpMult ?? 1) * descent.difficultyProfile.bossHpMultiplier,
      damageMult: descent.difficultyProfile.bossDamageMult,
      angle,
    });
    registerLiveBoss(sim, s3.bossEntity, { zoneId });
  }

  if (descent.floorStatus === 'boss_active' && s3.bossEntity !== null) {
    const bossAlive =
      sim.world.has(s3.bossEntity) && s3.bossEntity.has(Enemy) && (s3.bossEntity.get(Health)?.hp ?? 0) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
      }
      const syncRes = ops3.syncZoneFromSectorClearance(s3.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector3Progress(sim, s3, syncRes.state);
      s3.dirty = true;
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s3.lastDescentEvents = stepEvents;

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

registerSectorStepHandler('sector1', (sim) => sector1Step(sim as SimInternal));
registerSectorStepHandler('sector2', (sim) => sector2Step(sim as SimInternal));
registerSectorStepHandler('sector3', (sim) => sector3Step(sim as SimInternal));
