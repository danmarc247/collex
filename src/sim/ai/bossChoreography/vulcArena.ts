import type { Item, Tier } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import { angleDiff } from './geometry';
import { TAU } from './patterns';
import {
  resolveSector1BossPatternTiming,
  SECTOR1_BOSS_PATTERN_SPECS,
  SECTOR1_BOSS_PHASE3_ADD_COUNT,
  SECTOR1_PHASE_PATTERNS,
  type Sector1BossCombatPhase,
  type Sector1BossPatternId,
} from './vulcPatterns';
import type {
  Sector1BossAddUnit,
  Sector1BossEncounterState,
  Sector1BossTelegraph,
  Sector1HazardZone,
} from './vulcTypes';

/** Generates the guaranteed Tier 3+ reward item payload upon defeating VULC-9. */
export function createSector1BossRewardItem(seed: number, itemId = 1): Item {
  const rng = createRng(deriveSeed(seed, 'vulc9:reward-item'));
  const bonusDamage = rng.int(4, 10);
  const bonusStagger = rng.int(8, 16);
  const tier: Tier = rng.chance(0.25) ? 4 : 3;
  return {
    id: itemId,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: tier === 4 ? 'VULC-9 Overdrive Pole-Cannon' : 'VULC-9 Slag-Breaker Pole-Cannon',
    tier,
    level: 3,
    weaponClass: 'halberd',
    stats: {
      damage: 24 + bonusDamage,
      staggerPct: 14 + bonusStagger,
      critPct: 8,
    },
    affixes: [
      { id: 'slag_damage', stat: 'damage', value: bonusDamage, paradox: false },
      { id: 'slag_stagger', stat: 'staggerPct', value: bonusStagger, paradox: false },
    ],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: 'Salvaged from the molten core housing of VULC-9 in Sector 01.',
    value: tier === 4 ? 260 : 180,
  };
}

export function spawnSector1HazardZones(
  state: Sector1BossEncounterState,
  count: number,
): Sector1HazardZone[] {
  const rng = createRng(deriveSeed(state.seed, `vulc9:hazards:${state.nextHazardId}`));
  const spawned: Sector1HazardZone[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * TAU + rng.range(-0.35, 0.35);
    const dist = rng.range(2.2, Math.max(3.5, state.arenaRadius * 0.65));
    const maxSteps = 240;
    const zone: Sector1HazardZone = {
      id: state.nextHazardId++,
      kind: 'molten_floor',
      x: Number((state.bossX + Math.sin(angle) * dist).toFixed(3)),
      z: Number((state.bossZ + Math.cos(angle) * dist).toFixed(3)),
      radiusMeters: 2.2,
      damagePerStep: 0.35,
      remainingSteps: maxSteps,
      maxSteps,
      active: true,
    };
    state.hazardZones.push(zone);
    spawned.push({ ...zone });
  }
  state.hazardZonesActive = state.hazardZones.some((z) => z.active);
  return spawned;
}

export function spawnSector1AddWave(state: Sector1BossEncounterState): Sector1BossAddUnit[] {
  const rng = createRng(deriveSeed(state.seed, `vulc9:adds:${state.nextAddId}`));
  const spawned: Sector1BossAddUnit[] = [];
  for (let i = 0; i < SECTOR1_BOSS_PHASE3_ADD_COUNT; i++) {
    const angle = (i / SECTOR1_BOSS_PHASE3_ADD_COUNT) * TAU + rng.range(-0.2, 0.2);
    const dist = rng.range(4.0, Math.max(5.0, state.arenaRadius * 0.55));
    const add: Sector1BossAddUnit = {
      id: state.nextAddId++,
      kind: 'slag_add',
      hp: 65,
      maxHp: 65,
      x: Number((state.bossX + Math.sin(angle) * dist).toFixed(3)),
      z: Number((state.bossZ + Math.cos(angle) * dist).toFixed(3)),
      alive: true,
    };
    state.adds.push(add);
    spawned.push({ ...add });
  }
  return spawned;
}

export function buildSector1Telegraph(
  state: Sector1BossEncounterState,
  pattern: Sector1BossPatternId,
  phase: Sector1BossCombatPhase,
  targetX: number,
  targetZ: number,
): Sector1BossTelegraph {
  const spec = SECTOR1_BOSS_PATTERN_SPECS[pattern];
  const timing = resolveSector1BossPatternTiming(pattern, phase);
  const dx = targetX - state.bossX;
  const dz = targetZ - state.bossZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  return {
    attackIndex: state.attackCount++,
    pattern,
    phase,
    callout: spec.callout,
    originX: state.bossX,
    originZ: state.bossZ,
    targetX,
    targetZ,
    angle,
    rangeMeters: spec.rangeMeters,
    arcRad: spec.arcRad,
    widthMeters: spec.widthMeters,
    windupSteps: timing.windupSteps,
    activeSteps: timing.activeSteps,
    recoverySteps: timing.recoverySteps,
    cooldownSteps: timing.cooldownSteps,
    damage: Math.round(spec.baseDamage * (phase === 3 ? 1.3 : phase === 2 ? 1.15 : 1)),
    isHeavySlam: spec.isHeavySlam,
  };
}

export function pickNextSector1Pattern(
  state: Sector1BossEncounterState,
  phase: Sector1BossCombatPhase,
): Sector1BossPatternId {
  const pool = SECTOR1_PHASE_PATTERNS[phase];
  const rng = createRng(deriveSeed(state.seed, `vulc9:pat:${phase}:${state.patternCursor}`));
  state.patternCursor++;
  // Guarantee first Phase 1 opener is heavy_slag_slam for predictable parries/telegraph checks.
  if (state.attackCount === 0 && phase === 1) return 'heavy_slag_slam';
  return pool[rng.int(0, pool.length - 1)] as Sector1BossPatternId;
}

/** Pure hit-test for whether a player circle stands inside any active Sector 01 molten floor hazard zone. */
export function isPlayerInSector1HazardZone(
  state: Sector1BossEncounterState,
  px: number,
  pz: number,
  playerRadius = 0.4,
): boolean {
  for (const z of state.hazardZones) {
    if (!z.active) continue;
    if (Math.hypot(px - z.x, pz - z.z) <= z.radiusMeters + playerRadius) return true;
  }
  return false;
}

/** Pure hit-test against a Sector 01 boss telegraph volume. */
export function isPointInSector1BossTelegraph(
  telegraph: Sector1BossTelegraph,
  px: number,
  pz: number,
  targetRadius = 0.4,
): boolean {
  const dx = px - telegraph.originX;
  const dz = pz - telegraph.originZ;
  const dist = Math.hypot(dx, dz);
  if (dist > telegraph.rangeMeters + targetRadius) return false;
  if (telegraph.arcRad >= TAU || dist < 1e-6) return true;
  const hitAngle = Math.atan2(dx, dz);
  const pad = Math.asin(Math.min(1, targetRadius / dist));
  return Math.abs(angleDiff(hitAngle, telegraph.angle)) <= telegraph.arcRad * 0.5 + pad;
}

export function advanceHazardZones(state: Sector1BossEncounterState): void {
  if (state.phase < 2 || state.defeated) return;
  let expiredCount = 0;
  const remaining: Sector1HazardZone[] = [];
  for (const zone of state.hazardZones) {
    if (!zone.active) continue;
    zone.remainingSteps--;
    if (zone.remainingSteps <= 0) {
      expiredCount++;
    } else {
      remaining.push(zone);
    }
  }
  state.hazardZones = remaining;
  if (expiredCount > 0) {
    const replenished = spawnSector1HazardZones(state, expiredCount);
    state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones: replenished });
  }
  state.hazardZonesActive = state.hazardZones.some((z) => z.active);
}
