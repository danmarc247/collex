import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  createPhaseShiftShockwaveRenderer,
  SECTOR1_PHASE_SHIFT_RING_STYLES,
} from '../../../src/game/view/fx/bossTelegraphs';
import { LiveBossTelegraphs } from '../../../src/game/view/fx/liveBossTelegraphs';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { ACT2_CAPSTONE_BOSS_SPEC } from '../../../src/sim/enemies';
import { bossArchetypeForTileset } from '../../../src/sim/enemies/ecology';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import {
  BOSS_PHASE_SHIFT_INVULN_TICKS,
  BOSS_SPAWN_AHEAD_MAX_M,
  BOSS_SPAWN_AHEAD_MIN_M,
  findBossSpawnAheadOfPlayer,
  getActiveLiveBossTelegraphs,
  getActivePhaseShiftRings,
  getBossInvulnTicks,
  getBossPhase,
  getLiveBossState,
  getSector1ZoneBossSpec,
  isBossInvulnerable,
  isSector1ZoneBossId,
  registerLiveBoss,
  SECTOR1_ZONE_BOSS_IDS,
  type Sector1ZoneBossId,
  zoneBossSoundId,
} from '../../../src/sim/systems/bossChoreography';
import { circleFree } from '../../../src/sim/systems/collide';
import { damageEnemy, spawnZoneBossAheadOfPlayer } from '../../../src/sim/systems/combat';
import { must } from '../../../src/sim/systems/internal';
import { walkable } from '../../../src/sim/world/nav';
import { Body, Enemy, Facing, Health, Position } from '../../../src/sim/world/traits';
import { readModuleSource } from '../fixtures/moduleSource';
import {
  actions,
  hpOf,
  invulnerable,
  makeSim,
  placePlayer,
  player,
  playerPos,
  refSim,
  run,
  spawn,
} from './helpers';

describe('Live Boss Choreography: 3-phase transitions, 48-tick invuln, knockback & Sector 1 Zone Bosses', () => {
  test('Phase transitions at 66% and 33% HP grant 48 fixed ticks (0.8 s) invulnerability and emit phaseShiftKnockback', () => {
    const sim = refSim(42);
    invulnerable(sim);
    placePlayer(sim, 12, 12);

    const boss = spawn(sim, 'understudy', 12, 15, { awake: true });
    registerLiveBoss(sim, boss, { zoneId: 'corroded_noir', seed: 42 });
    // Advance one setup step so initializeLiveEnemies freezes spawn level & maxHp before combat assertions.
    step(sim, actions());

    const maxHp = must(boss.get(Health)).max;
    expect(maxHp).toBeGreaterThan(0);
    expect(getBossPhase(sim.world, boss)).toBe(1);
    expect(isBossInvulnerable(sim.world, boss)).toBe(false);
    expect(BOSS_PHASE_SHIFT_INVULN_TICKS).toBe(48);
    expect(BOSS_PHASE_SHIFT_INVULN_TICKS / 60).toBeCloseTo(0.8, 10);

    // Non-lethal hit that leaves boss above 66% HP does not trigger phase shift
    const smallRaw = Math.round(maxHp * 0.1);
    const dealt1 = damageEnemy(sim, boss, smallRaw, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(dealt1).toBeGreaterThan(0);
    expect(getBossPhase(sim.world, boss)).toBe(1);
    expect(getBossInvulnTicks(sim.world, boss)).toBe(0);
    expect(getLiveBossState(sim.world, boss)?.phaseShiftHistory).toHaveLength(0);

    // Drop HP to/below 66% -> Phase 1 -> 2, 48 invulnTicks, knockback impulse + push on K-04
    const playerBeforeShift1 = { ...playerPos(sim) };
    const toPhase2Raw = Math.ceil(hpOf(boss) - maxHp * 0.6) + 20;
    const dealt2 = damageEnemy(sim, boss, toPhase2Raw, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(dealt2).toBeGreaterThan(0);
    expect(hpOf(boss) / maxHp).toBeLessThanOrEqual(0.66);
    expect(getBossPhase(sim.world, boss)).toBe(2);
    expect(isBossInvulnerable(sim.world, boss)).toBe(true);
    expect(getBossInvulnTicks(sim.world, boss)).toBe(48);

    const impulses1 = [...(getLiveBossState(sim.world, boss)?.phaseShiftHistory ?? [])];
    expect(impulses1).toHaveLength(1);
    expect(impulses1[0]).toMatchObject({
      zoneId: 'corroded_noir',
      fromPhase: 1,
      toPhase: 2,
      invulnTicks: 48,
    });

    // K-04 was 3 m from boss (< 6.5 m shockwave radius), so shockwave pushed K-04 away from boss
    const playerAfterShift1 = playerPos(sim);
    const distBefore = Math.hypot(playerBeforeShift1.x - 12, playerBeforeShift1.z - 15);
    const distAfter = Math.hypot(playerAfterShift1.x - 12, playerAfterShift1.z - 15);
    expect(distAfter).toBeGreaterThan(distBefore + 1.0);

    // Active 48-tick phase-shift shockwave ring telegraph is live
    const rings1 = getActivePhaseShiftRings(sim.world);
    expect(rings1).toHaveLength(1);
    expect(rings1[0]?.remainingTicks).toBe(48);
    expect(rings1[0]?.zoneId).toBe('corroded_noir');

    // Incoming damage during the 48-tick invulnerability window is blocked cleanly
    const hpFrozen = hpOf(boss);
    expect(damageEnemy(sim, boss, 500, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(0);
    expect(hpOf(boss)).toBe(hpFrozen);

    // Advance 47 ticks -> still invulnerable (1 tick remaining)
    run(sim, actions(), 47);
    expect(getBossInvulnTicks(sim.world, boss)).toBe(1);
    expect(isBossInvulnerable(sim.world, boss)).toBe(true);
    expect(damageEnemy(sim, boss, 500, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(0);
    expect(hpOf(boss)).toBe(hpFrozen);

    // 48th tick -> invulnerability ends cleanly and ring clears
    step(sim, actions());
    expect(getBossInvulnTicks(sim.world, boss)).toBe(0);
    expect(isBossInvulnerable(sim.world, boss)).toBe(false);
    expect(getActivePhaseShiftRings(sim.world)).toHaveLength(0);

    // Place K-04 back within shockwave radius and drop HP below 33% -> Phase 2 -> 3
    placePlayer(sim, 12, 12);
    const toPhase3Raw = Math.ceil(hpOf(boss) - maxHp * 0.25) + 20;
    const dealt3 = damageEnemy(sim, boss, toPhase3Raw, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(dealt3).toBeGreaterThan(0);
    expect(hpOf(boss) / maxHp).toBeLessThanOrEqual(0.33);
    expect(getBossPhase(sim.world, boss)).toBe(3);
    expect(isBossInvulnerable(sim.world, boss)).toBe(true);
    expect(getBossInvulnTicks(sim.world, boss)).toBe(48);

    const impulses2 = getLiveBossState(sim.world, boss)?.phaseShiftHistory.slice(1) ?? [];
    expect(impulses2).toHaveLength(1);
    expect(impulses2[0]).toMatchObject({
      zoneId: 'corroded_noir',
      fromPhase: 2,
      toPhase: 3,
      invulnTicks: 48,
    });

    // Wait out the second 48-tick invulnerability, then kill cleanly
    run(sim, actions(), 48);
    expect(isBossInvulnerable(sim.world, boss)).toBe(false);
    const lethal = damageEnemy(sim, boss, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(lethal).toBeGreaterThan(0);
    expect(boss.has(Enemy)).toBe(false);
    expect(getLiveBossState(sim.world, boss)).toBeUndefined();
  });

  test('lethal one-shot on non-invulnerable boss still kills cleanly without blocking', () => {
    const sim = refSim(9);
    const boss = spawn(sim, 'understudy', 12, 16, { awake: true });
    const dealt = damageEnemy(sim, boss, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(dealt).toBeGreaterThan(0);
    expect(boss.has(Enemy)).toBe(false);
  });

  test.each<Sector1ZoneBossId>(['corroded_noir', 'subdeck_media', 'cyanotype_vault'])(
    'supports Sector 1 Zone Boss %s across all 3 phases and spawns 6-8 m ahead of K-04',
    (zoneId) => {
      const sim = refSim(17);
      invulnerable(sim);
      placePlayer(sim, 12, 12);
      const pe = player(sim);
      pe.set(Facing, { angle: 0, prev: 0 });

      const { entity: boss, placement } = spawnZoneBossAheadOfPlayer(sim, zoneId, { seed: 17 });
      const bossPos = must(boss.get(Position));
      const bossRadius = must(boss.get(Body)).radius;

      expect(placement.walkable).toBe(true);
      expect(walkable(sim.nav, bossPos.x, bossPos.z)).toBe(true);
      expect(circleFree(sim.nav, bossPos.x, bossPos.z, bossRadius)).toBe(true);
      expect(placement.distanceM).toBeGreaterThanOrEqual(BOSS_SPAWN_AHEAD_MIN_M);
      expect(placement.distanceM).toBeLessThanOrEqual(BOSS_SPAWN_AHEAD_MAX_M);
      expect(placement.inRange).toBe(true);
      expect(placement.usedFallback).toBe(false);

      const spec = getSector1ZoneBossSpec(zoneId);
      const st = getLiveBossState(sim.world, boss);
      expect(st?.zoneId).toBe(zoneId);
      expect(st?.bossName).toBe(spec.bossName);

      // Step until attack telegraph emits; verify pattern belongs to zone's Phase 1 pool
      let sawAttackTelegraph = false;
      for (let i = 0; i < 60; i++) {
        step(sim, actions());
        const active = getActiveLiveBossTelegraphs(sim.world);
        if (active.length > 0) {
          sawAttackTelegraph = true;
          expect(active[0]?.zoneId).toBe(zoneId);
          expect(spec.phasePatterns[1]).toContain(active[0]?.attack.pattern);
          break;
        }
      }
      expect(sawAttackTelegraph).toBe(true);

      // Trigger Phase 2 and Phase 3 transitions and verify zone-specific knockback + ring
      const maxHp = must(boss.get(Health)).max;
      // Use a hit large enough to cross 66% even with boss +3 level delta mitigation
      damageEnemy(sim, boss, Math.ceil(maxHp * 0.6), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      expect(hpOf(boss) / maxHp).toBeLessThanOrEqual(0.66);
      expect(getBossPhase(sim.world, boss)).toBe(2);
      expect(getActivePhaseShiftRings(sim.world)[0]?.radiusMeters).toBe(spec.shockwaveRadiusMeters);

      run(sim, actions(), 48);
      damageEnemy(sim, boss, Math.ceil(maxHp * 0.6), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      expect(hpOf(boss) / maxHp).toBeLessThanOrEqual(0.33);
      expect(getBossPhase(sim.world, boss)).toBe(3);
      const knockbacks = getLiveBossState(sim.world, boss)?.phaseShiftHistory ?? [];
      expect(knockbacks).toHaveLength(2);
      expect(knockbacks[0]?.zoneId).toBe(zoneId);
      expect(knockbacks[1]?.zoneId).toBe(zoneId);
    },
  );

  test('findBossSpawnAheadOfPlayer finds walkable 6-8 m placement across headings and procedural tenement maps', () => {
    const headings = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    for (const angle of headings) {
      const sim = refSim(23);
      placePlayer(sim, 12, 12);
      player(sim).set(Facing, { angle, prev: angle });
      const res = findBossSpawnAheadOfPlayer(sim);
      expect(res.walkable).toBe(true);
      expect(res.distanceM).toBeGreaterThanOrEqual(6);
      expect(res.distanceM).toBeLessThanOrEqual(8);
      expect(res.inRange).toBe(true);
    }

    // Procedural tenement map check
    const tenSim = makeSim({ seed: 77, scene: 'tenement' });
    const placement = findBossSpawnAheadOfPlayer(tenSim);
    expect(placement.walkable).toBe(true);
    expect(circleFree(tenSim.nav, placement.x, placement.z, 1.1)).toBe(true);
    if (!placement.usedFallback) {
      expect(placement.distanceM).toBeGreaterThanOrEqual(6);
      expect(placement.distanceM).toBeLessThanOrEqual(8);
    }
  });

  test('determinism and purity: identical seed produces identical phase-shift history and zero forbidden imports', () => {
    const runSequence = (seed: number) => {
      const sim = refSim(seed);
      invulnerable(sim);
      const { entity: boss } = spawnZoneBossAheadOfPlayer(sim, 'subdeck_media', { seed });
      step(sim, actions());
      const maxHp = must(boss.get(Health)).max;
      damageEnemy(sim, boss, Math.ceil(maxHp * 0.6), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      run(sim, actions(), 50);
      damageEnemy(sim, boss, Math.ceil(maxHp * 0.6), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      run(sim, actions(), 10);
      return {
        knockbacks: (getLiveBossState(sim.world, boss)?.phaseShiftHistory ?? []).map((kb) => ({
          ...kb,
          entity: kb.entity & 0xfffff,
        })),
        pos: { ...playerPos(sim) },
        hp: hpOf(boss),
        phase: getBossPhase(sim.world, boss),
      };
    };

    expect(runSequence(101)).toEqual(runSequence(101));

    for (const file of ['src/sim/systems/bossChoreography.ts', 'src/sim/systems/combat.ts']) {
      const raw = readModuleSource(file);
      const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(/\bfrom\s+['"]three\b/.test(codeOnly)).toBe(false);
      expect(/\b(window|document|Math\.random|Date\.now)\b/.test(codeOnly)).toBe(false);
    }
  });
});

describe('Phase-shift shockwave ring telegraphs (WebGPU bossTelegraphs.ts)', () => {
  test('renders crisp zone-specific phase-shift shockwave rings for all 3 Sector 1 Zone Bosses', () => {
    const parent = new THREE.Group();
    const renderer = createPhaseShiftShockwaveRenderer({ parent, resolution: [1280, 720] });

    expect(renderer.capacity).toBeGreaterThanOrEqual(3);
    expect(renderer.activeCount()).toBe(0);

    const rings = SECTOR1_ZONE_BOSS_IDS.map((zoneId, idx) => ({
      kind: 'phase_shift_ring' as const,
      entity: 100 + idx,
      zoneId,
      phase: (idx === 0 ? 2 : 3) as 2 | 3,
      originX: idx * 10,
      originZ: -idx * 4,
      radiusMeters: SECTOR1_PHASE_SHIFT_RING_STYLES[zoneId].defaultRadiusMeters,
      remainingTicks: 24,
      totalTicks: 48,
      progress: 0.5,
      active: true,
    }));

    renderer.sync(rings);
    expect(renderer.activeCount()).toBe(3);
    renderer.update(0.4);

    for (let i = 0; i < SECTOR1_ZONE_BOSS_IDS.length; i++) {
      const zoneId = SECTOR1_ZONE_BOSS_IDS[i] as Sector1ZoneBossId;
      const slot = renderer.group.children[i] as THREE.Group;
      expect(slot.visible).toBe(true);
      expect(slot.position.x).toBe(i * 10);
      expect(slot.position.z).toBe(-i * 4);
      const boundary = slot.getObjectByName(`phase-shift-boundary-${i}`) as THREE.Object3D & {
        material: THREE.Line2NodeMaterial;
      };
      expect(boundary.material.isLine2NodeMaterial).toBe(true);
      expect(boundary.material.color.getHex()).toBe(SECTOR1_PHASE_SHIFT_RING_STYLES[zoneId].outerColor);
    }

    renderer.sync(null);
    expect(renderer.activeCount()).toBe(0);

    renderer.dispose();
    expect(renderer.disposed).toBe(true);
  });
});

test('live boss sync leaves manual previews alone and clears each departed sector once', () => {
  const sim = refSim(42);
  const calls: string[] = [];
  const view = new LiveBossTelegraphs(
    { syncAttack: () => calls.push('first'), update: () => {}, clear: () => calls.push('clear first') },
    {
      syncLiveTelegraph: () => calls.push('second'),
      update: () => {},
      clear: () => calls.push('clear second'),
    },
    {
      sync: (rings) => {
        if (!rings) calls.push('reset rings');
      },
      update: () => {},
    },
  );
  view.sync(observeWorld(sim));
  expect(calls).toEqual([]);
  invulnerable(sim);
  placePlayer(sim, 12, 12);
  const boss = spawn(sim, 'understudy', 12, 15, { awake: true });
  registerLiveBoss(sim, boss, { zoneId: 'corroded_noir', seed: 42 });
  const state = must(getLiveBossState(sim.world, boss));
  for (let i = 0; i < 120 && !state.activeAttackTelegraph?.active; i++) step(sim, actions());
  const first = must(state.activeAttackTelegraph);
  view.sync(observeWorld(sim));
  state.activeAttackTelegraph = { ...first, bossArchetype: 'amber_hydra' };
  view.sync(observeWorld(sim));
  view.sync(observeWorld(sim));
  state.activeAttackTelegraph = null;
  view.sync(observeWorld(sim));
  view.sync(observeWorld(sim));
  expect(calls).toEqual(['first', 'second', 'clear first', 'second', 'clear second']);
  state.activeAttackTelegraph = first;
  view.sync(observeWorld(sim));
  view.clear();
  state.activeAttackTelegraph = null;
  view.sync(observeWorld(sim));
  expect(calls.slice(5)).toEqual(['first', 'clear first', 'clear second', 'reset rings']);
});

describe('Catalog-backed boss IDs and external boss sound resolution', () => {
  test('SECTOR1_ZONE_BOSS_IDS and isSector1ZoneBossId stay aligned with SECTOR_CATALOG[1]', () => {
    expect(SECTOR1_ZONE_BOSS_IDS).toEqual(SECTOR_CATALOG[1].zoneTilesets);
    for (const id of SECTOR_CATALOG[1].zoneTilesets) {
      expect(isSector1ZoneBossId(id)).toBe(true);
    }
    expect(isSector1ZoneBossId(SECTOR_CATALOG[2].zoneTilesets[0])).toBe(false);
    expect(isSector1ZoneBossId(SECTOR_CATALOG[5].finaleTileset)).toBe(false);
    expect(isSector1ZoneBossId(null)).toBe(false);
    expect(isSector1ZoneBossId(undefined)).toBe(false);
    expect(isSector1ZoneBossId('unknown_zone')).toBe(false);
  });

  test('external boss sound resolution derives from bossArchetype with finale tileset fallback', () => {
    const finaleTileset = SECTOR_CATALOG[5].finaleTileset;
    const finaleArchetype = bossArchetypeForTileset(finaleTileset);

    const sim = refSim(7);
    const bareExternal = spawn(sim, 'understudy', 12, 14, { awake: true });
    const bareState = registerLiveBoss(sim, bareExternal, { external: true });
    expect(bareState.bossArchetype).toBe(finaleArchetype);
    expect(zoneBossSoundId(sim.world, bareExternal)).toBe(finaleArchetype);

    // Clearing bossArchetype on an external boss falls back to the finale archetype
    bareState.bossArchetype = '';
    expect(zoneBossSoundId(sim.world, bareExternal)).toBe(finaleArchetype);

    const finaleBoss = spawn(sim, 'understudy', 14, 14, { awake: true });
    const finaleState = registerLiveBoss(sim, finaleBoss, { zoneId: finaleTileset, external: true });
    expect(finaleState.bossArchetype).toBe(finaleArchetype);
    expect(zoneBossSoundId(sim.world, finaleBoss)).toBe(finaleArchetype);

    const customExternal = spawn(sim, 'understudy', 16, 14, { awake: true });
    const customState = registerLiveBoss(sim, customExternal, {
      bossArchetype: 'custom_external_sovereign',
      external: true,
    });
    expect(customState.bossArchetype).toBe('custom_external_sovereign');
    expect(zoneBossSoundId(sim.world, customExternal)).toBe('custom_external_sovereign');

    // Non-external fallback boss uses Sector 1 catalog defaults and has no zone-specific sound id
    const fallbackBoss = spawn(sim, 'understudy', 10, 14, { awake: true });
    const fallbackState = registerLiveBoss(sim, fallbackBoss);
    const defaultS1 = SECTOR_CATALOG[1].zoneTilesets[0];
    expect(fallbackState).toMatchObject({
      sector: 1,
      zoneKnown: false,
      zoneId: defaultS1,
      bossArchetype: getSector1ZoneBossSpec(defaultS1).archetype,
    });
    expect(zoneBossSoundId(sim.world, fallbackBoss)).toBeUndefined();
  });

  test('Sector 2 capstone and fallback registration resolve from catalog and capstone spec', () => {
    const sim = refSim(13);
    const capstone = spawn(sim, 'understudy', 12, 14, { awake: true });
    const capState = registerLiveBoss(sim, capstone, { bossArchetype: ACT2_CAPSTONE_BOSS_SPEC.id });
    expect(capState).toMatchObject({
      sector: 2,
      zoneKnown: true,
      zoneId: SECTOR_CATALOG[1].zoneTilesets[0],
      isCapstone: true,
      bossArchetype: ACT2_CAPSTONE_BOSS_SPEC.id,
      bossName: ACT2_CAPSTONE_BOSS_SPEC.name,
    });

    const fallbackS2 = spawn(sim, 'understudy', 14, 14, { awake: true });
    sim.sector2EntityMeta = {
      ...(sim.sector2EntityMeta ?? {}),
      [fallbackS2 as number]: {
        entity: fallbackS2 as number,
        zoneId: 'unknown_s2_zone' as never,
        archetypeId: 'foundry_smelter',
        isBoss: true,
        isCapstone: false,
        affixes: [],
        act2Affixes: [],
        spawnLevel: 10,
      },
    };
    const s2State = registerLiveBoss(sim, fallbackS2);
    expect(s2State).toMatchObject({
      sector: 2,
      zoneKnown: true,
      zoneId: SECTOR_CATALOG[1].zoneTilesets[0],
      sector2ZoneId: SECTOR_CATALOG[2].zoneTilesets[0],
      isCapstone: false,
    });
  });
});
