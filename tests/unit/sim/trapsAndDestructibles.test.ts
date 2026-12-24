import { describe, expect, it } from 'vitest';
import {
  addArcPylon,
  addCoolantConduit,
  addCoolantPool,
  addDestructibleCover,
  addPressureVent,
  addSlagCanister,
  addTrapUnit,
  COVER_TIER_SPECS,
  COVER_TIERS,
  circleCollidesWithCoverOrWall,
  computeRayDistance,
  createTrapSimState,
  damageCoolantConduit,
  damageCover,
  damageSlagCanister,
  HAZARD_TUNING,
  hasLineOfSight,
  isPointObscuredBySteam,
  moveTrapUnit,
  resolveProjectileShot,
  SECTOR_HAZARD_SCALES,
  SECTOR_NUMBERS,
  stepManyTraps,
  stepTrapsAndDestructibles,
} from '../../../src/sim/systems/trapsAndDestructibles';
import { Paint } from '../../../src/sim/world/events';

describe('environmental traps and destructible cover system', () => {
  describe('sectors and cover tiers', () => {
    it('supports all 5 sectors and tiered cover HP definitions', () => {
      expect(SECTOR_NUMBERS).toEqual([1, 2, 3, 4, 5]);
      for (const n of SECTOR_NUMBERS) {
        const scale = SECTOR_HAZARD_SCALES[n];
        expect(scale.sector).toBe(n);
        expect(scale.hpMult).toBeGreaterThanOrEqual(1);
        expect(scale.damageMult).toBeGreaterThanOrEqual(1);
        expect(scale.buildupMult).toBeGreaterThanOrEqual(1);
      }

      expect(COVER_TIER_SPECS.industrial_crate.hp).toBe(100);
      let prevHp = 0;
      for (const tier of COVER_TIERS) {
        const spec = COVER_TIER_SPECS[tier];
        expect(spec.hp).toBeGreaterThan(prevHp);
        expect(spec.shatterThreshold).toBeGreaterThan(0);
        expect(spec.shatterThreshold).toBeLessThan(spec.hp);
        prevHp = spec.hp;
      }
    });
  });

  describe('explosive slag canisters', () => {
    it('detonates on zero HP, applies radial damage and burn buildup, and chains to nearby canisters after their own fuse', () => {
      const state = createTrapSimState({ seed: 11, sector: 1 });
      const canisterA = addSlagCanister(state, { id: 'slag_a', x: 10, z: 5, hp: 40 });
      const canisterB = addSlagCanister(state, { id: 'slag_b', x: 12.5, z: 5, hp: 40 });
      const canisterC = addSlagCanister(state, { id: 'slag_c', x: 15.2, z: 5, hp: 40 });
      const enemyNearA = addTrapUnit(state, { id: 'e_near_a', kind: 'enemy', x: 10.5, z: 6.5, hp: 200 });
      const enemyNearB = addTrapUnit(state, { id: 'e_near_b', kind: 'enemy', x: 13.0, z: 6.5, hp: 200 });

      const shot = resolveProjectileShot(state, {
        id: 'proj_1',
        originX: 5,
        originZ: 5,
        dirX: 1,
        dirZ: 0,
        maxRange: 20,
        damage: 45,
      });

      expect(shot.hitIds).toEqual(['slag_a']);
      // It warns first, then explodes
      const { fuseSteps, chainFuseSteps } = HAZARD_TUNING.slag;
      expect(canisterA.detonated).toBe(false);
      expect(enemyNearA.hp).toBe(200);
      const eventsA = Array.from({ length: fuseSteps }, () => [...stepTrapsAndDestructibles(state)]).flat();
      expect(canisterA.detonated).toBe(true);
      expect(canisterB.detonated).toBe(false);
      expect(canisterB.fuseSteps).toBe(chainFuseSteps);
      expect(canisterB.ignitionBuildup).toBeGreaterThanOrEqual(canisterB.ignitionThreshold);
      expect(canisterC.detonated).toBe(false);

      // Units in A's blast radius took damage and burn buildup
      expect(enemyNearA.hp).toBe(200 - HAZARD_TUNING.slag.damage);
      expect(enemyNearA.burnBuildup).toBe(HAZARD_TUNING.slag.burnBuildup);
      expect(enemyNearB.hp).toBe(200 - HAZARD_TUNING.slag.damage);

      const detonateEvents0 = eventsA.filter((e) => e.type === 'slagDetonated');
      expect(detonateEvents0).toHaveLength(1);
      expect(eventsA).toContainEqual({
        type: 'slagIgnited',
        canisterId: 'slag_b',
        x: 12.5,
        z: 5,
        fuseSteps: chainFuseSteps,
      });
      expect(eventsA).toContainEqual({
        type: 'paintDrop',
        sourceId: 'slag_a',
        x: 10,
        z: 5,
        radius: canisterA.blastRadius,
        paint: Paint.AMBER,
      });

      // Its fuse burned down: B detonates and ignites C
      const chain = () =>
        Array.from({ length: chainFuseSteps }, () => [...stepTrapsAndDestructibles(state)]).flat();
      const eventsStep1 = chain();
      expect(canisterB.detonated).toBe(true);
      expect(canisterC.detonated).toBe(false);
      expect(canisterC.fuseSteps).toBe(chainFuseSteps);
      expect(eventsStep1.filter((e) => e.type === 'slagDetonated')).toHaveLength(1);
      expect(enemyNearA.burnActive).toBe(true);
      expect(enemyNearB.burnActive).toBe(true);

      // Then C detonates
      const eventsStep2 = chain();
      expect(canisterC.detonated).toBe(true);
      expect(eventsStep2.filter((e) => e.type === 'slagDetonated')).toHaveLength(1);
    });

    it('scales slag canister damage across higher sectors', () => {
      const s1 = createTrapSimState({ seed: 7, sector: 1 });
      const c1 = addSlagCanister(s1, { id: 'c1', x: 5, z: 5 });
      const u1 = addTrapUnit(s1, { id: 'u1', x: 6, z: 5, hp: 300 });
      damageSlagCanister(s1, c1.id, c1.hp);
      for (let i = 0; i < HAZARD_TUNING.slag.fuseSteps; i++) stepTrapsAndDestructibles(s1);

      const s5 = createTrapSimState({ seed: 7, sector: 5 });
      const c5 = addSlagCanister(s5, { id: 'c5', x: 5, z: 5 });
      const u5 = addTrapUnit(s5, { id: 'u5', x: 6, z: 5, hp: 300 });
      damageSlagCanister(s5, c5.id, c5.hp);
      for (let i = 0; i < HAZARD_TUNING.slag.fuseSteps; i++) stepTrapsAndDestructibles(s5);

      expect(300 - u5.hp).toBeGreaterThan(300 - u1.hp);
    });
  });

  describe('live coolant conduits and coolant pools', () => {
    it('ruptures upon weapon breach, creates a fixed-duration pool, and reduces movement speed by 40%', () => {
      const state = createTrapSimState({ seed: 7, sector: 1 });
      const conduit = addCoolantConduit(state, {
        id: 'cool_1',
        x: 10,
        z: 10,
        hp: 30,
        poolRadius: 3.0,
        poolDurationSteps: 120,
      });
      const player = addTrapUnit(state, { id: 'player', kind: 'player', x: 10.5, z: 10, hp: 100 });
      const enemy = addTrapUnit(state, { id: 'enemy', kind: 'enemy', x: 11.5, z: 10, hp: 100 });
      const outside = addTrapUnit(state, { id: 'outside', kind: 'enemy', x: 20, z: 20, hp: 100 });

      const shot = resolveProjectileShot(state, {
        id: 'shot_coolant',
        originX: 5,
        originZ: 10,
        dirX: 1,
        dirZ: 0,
        maxRange: 15,
        damage: 35,
      });

      expect(shot.hitIds).toEqual(['cool_1']);
      expect(conduit.ruptured).toBe(true);
      expect(state.coolantPools).toHaveLength(1);
      expect(state.events.some((e) => e.type === 'coolantRuptured')).toBe(true);
      expect(state.events).toContainEqual({
        type: 'paintDrop',
        sourceId: 'cool_1',
        x: 10,
        z: 10,
        radius: 3.0,
        paint: Paint.CYAN,
      });

      stepTrapsAndDestructibles(state);
      expect(player.speedMult).toBeCloseTo(0.6, 5);
      expect(enemy.speedMult).toBeCloseTo(0.6, 5);
      expect(outside.speedMult).toBe(1);

      // Verify moveTrapUnit moves slowed unit by 60% of normal delta (40% reduction)
      const startX = player.x;
      moveTrapUnit(state, 'player', 1.0, 0);
      expect(player.x - startX).toBeCloseTo(0.6, 5);

      // Step until pool expires (119 more steps)
      const allEvents = stepManyTraps(state, 119);
      const pool = state.coolantPools[0];
      expect(pool?.expired).toBe(true);
      expect(pool?.remainingSteps).toBe(0);
      expect(allEvents.some((e) => e.type === 'coolantPoolExpired')).toBe(true);

      // Next step restores normal speed when not frozen
      player.frozen = false;
      player.frozenSteps = 0;
      stepTrapsAndDestructibles(state);
      expect(player.speedMult).toBe(1);
    });

    it('accumulates cold buildup and freezes units when threshold is reached', () => {
      const state = createTrapSimState({ seed: 7 });
      addCoolantPool(state, {
        id: 'pool_freeze',
        x: 4,
        z: 4,
        radius: 3,
        durationSteps: 200,
        coldBuildupPerStep: 25,
      });
      const unit = addTrapUnit(state, { id: 'u1', x: 4, z: 4, hp: 100 });

      stepManyTraps(state, 3);
      expect(unit.coldBuildup).toBe(75);
      expect(unit.frozen).toBe(false);

      const ev4 = stepTrapsAndDestructibles(state);
      expect(unit.frozen).toBe(true);
      expect(unit.speedMult).toBe(0);
      expect(ev4).toContainEqual({
        type: 'unitFrozen',
        unitId: 'u1',
        durationSteps: HAZARD_TUNING.coolant.freezeDurationSteps,
      });
    });

    it('does not rupture a coolant conduit on non-lethal damage', () => {
      const state = createTrapSimState({ seed: 7 });
      const conduit = addCoolantConduit(state, { id: 'c1', x: 5, z: 5, hp: 30 });
      const pool = damageCoolantConduit(state, 'c1', 10);
      expect(pool).toBeNull();
      expect(conduit.ruptured).toBe(false);
      expect(conduit.hp).toBe(20);
    });
  });

  describe('pressure vents (steam pressure valves)', () => {
    it('vents periodically on fixed-step cadence and applies stagger, knockback, and obscuration', () => {
      const state = createTrapSimState({ seed: 7 });
      const vent = addPressureVent(state, {
        id: 'vent_1',
        x: 2,
        z: 5,
        dirX: 1,
        dirZ: 0,
        range: 6,
        halfWidth: 0.7,
        intervalSteps: 60,
        activeSteps: 15,
        stagger: 40,
        knockback: 1.5,
        damage: 8,
      });
      const target = addTrapUnit(state, { id: 'target', x: 5, z: 5, hp: 100 });

      // Steps 1..59: inactive
      stepManyTraps(state, 59);
      expect(vent.active).toBe(false);
      expect(target.stagger).toBe(0);
      expect(target.x).toBe(5);
      expect(target.hp).toBe(100);
      expect(isPointObscuredBySteam(state, 5, 5)).toBe(false);

      // Step 60: reaches venting interval phase
      const ev60 = stepTrapsAndDestructibles(state);
      expect(vent.active).toBe(true);
      expect(ev60.some((e) => e.type === 'pressureVentStart')).toBe(true);
      expect(ev60.some((e) => e.type === 'pressureVentHit' && e.unitId === 'target')).toBe(true);
      expect(target.stagger).toBe(40);
      expect(target.x).toBeCloseTo(6.5, 4);
      expect(target.hp).toBe(92);
      expect(target.obscured).toBe(true);
      expect(isPointObscuredBySteam(state, 4, 5)).toBe(true);

      // Remains active during steps 61..74 without re-applying burst hit to same unit
      stepManyTraps(state, 14);
      expect(vent.active).toBe(true);
      expect(target.stagger).toBe(40);
      expect(target.hp).toBe(92);

      // Step 75: venting window ends
      const ev75 = stepTrapsAndDestructibles(state);
      expect(vent.active).toBe(false);
      expect(ev75.some((e) => e.type === 'pressureVentEnd')).toBe(true);

      // Step 120: second venting cycle fires
      stepManyTraps(state, 45);
      expect(vent.active).toBe(true);
      expect(target.stagger).toBe(80);
    });

    it('blocks steam ray with intact destructible cover and restores full range after cover destruction', () => {
      const state = createTrapSimState({ seed: 7 });
      addPressureVent(state, {
        id: 'vent_los',
        x: 0,
        z: 5,
        dirX: 1,
        dirZ: 0,
        range: 8,
        intervalSteps: 10,
        activeSteps: 4,
      });
      addDestructibleCover(state, {
        id: 'crate_blocker',
        x: 3,
        z: 5,
        tier: 'industrial_crate',
        hp: 50,
      });
      const shielded = addTrapUnit(state, { id: 'shielded', x: 6, z: 5, hp: 100 });

      expect(hasLineOfSight(state, 0, 5, 6, 5)).toBe(false);
      expect(computeRayDistance(state, 0, 5, 1, 0, 8)).toBeLessThan(3);

      stepManyTraps(state, 10);
      expect(shielded.hp).toBe(100);
      expect(shielded.stagger).toBe(0);
      expect(shielded.obscured).toBe(false);

      // Destroy cover crate, then wait for next vent pulse
      damageCover(state, 'crate_blocker', 60);
      expect(hasLineOfSight(state, 0, 5, 6, 5)).toBe(true);

      stepManyTraps(state, 10);
      expect(shielded.hp).toBeLessThan(100);
      expect(shielded.stagger).toBeGreaterThan(0);
    });
  });

  describe('arc pylons (tripwire arc beacons)', () => {
    it('triggers instant shock buildup on beam crossing, chains lightning to nearest adjacent units, and rearms', () => {
      const state = createTrapSimState({ seed: 7 });
      const pylon = addArcPylon(state, {
        id: 'pylon_1',
        ax: 10,
        az: 2,
        bx: 10,
        bz: 8,
        rearmSteps: 20,
        shockBuildup: 100,
        damage: 25,
        chainRange: 4,
        maxChains: 2,
        chainDamageFalloff: 0.6,
        chainShockFalloff: 0.5,
      });
      const runner = addTrapUnit(state, { id: 'runner', kind: 'player', x: 8, z: 5, hp: 100 });
      const allyNear = addTrapUnit(state, { id: 'ally_near', kind: 'enemy', x: 13, z: 5, hp: 100 });
      const allyHop2 = addTrapUnit(state, { id: 'ally_hop2', kind: 'enemy', x: 15, z: 5, hp: 100 });
      const farUnit = addTrapUnit(state, { id: 'far', kind: 'enemy', x: 30, z: 30, hp: 100 });

      // Cross corridor beam from (8, 5) to (12, 5) in one step
      runner.x = 12;
      const ev = stepTrapsAndDestructibles(state);

      expect(pylon.armed).toBe(false);
      expect(pylon.cooldownSteps).toBe(20);
      expect(runner.shockActive).toBe(true);
      expect(runner.hp).toBe(75);
      expect(allyNear.hp).toBe(85);
      expect(allyNear.shockBuildup).toBe(50);
      expect(allyHop2.hp).toBe(91);
      expect(allyHop2.shockBuildup).toBe(25);
      expect(farUnit.hp).toBe(100);

      const trig = ev.find((e) => e.type === 'arcPylonTriggered');
      expect(trig).toBeDefined();
      if (trig && trig.type === 'arcPylonTriggered') {
        expect(trig.triggerUnitId).toBe('runner');
        expect(trig.chainTargets.map((c) => c.toUnitId)).toEqual(['ally_near', 'ally_hop2']);
      }

      // Rearms after cooldownSteps
      const rearmEvents = stepManyTraps(state, 20);
      expect(pylon.armed).toBe(true);
      expect(rearmEvents).toContainEqual({ type: 'arcPylonRearmed', pylonId: 'pylon_1' });
    });
  });

  describe('destructible cover objects and bullet penetration', () => {
    it('absorbs cumulative damage through shatter threshold, clears collision/LoS on destruction, and emits debris/paint/loot events', () => {
      const state = createTrapSimState({ seed: 42, sector: 2 });
      const cover = addDestructibleCover(state, {
        id: 'crate_1',
        tier: 'industrial_crate',
        x: 10,
        z: 5,
      });

      expect(cover.hp).toBe(100);
      expect(cover.integrity).toBe('intact');
      expect(circleCollidesWithCoverOrWall(state, 10, 5.4, 0.4)).toBe(true);
      expect(hasLineOfSight(state, 5, 5, 15, 5)).toBe(false);

      // First hit: damaged (60 HP remaining)
      const hit1 = damageCover(state, 'crate_1', 40);
      expect(hit1.destroyed).toBe(false);
      expect(hit1.shatteredNow).toBe(false);
      expect(cover.integrity).toBe('damaged');
      expect(cover.hp).toBe(60);

      // Second hit: crosses shatter threshold (20 HP remaining <= 25)
      const hit2 = damageCover(state, 'crate_1', 40);
      expect(hit2.destroyed).toBe(false);
      expect(hit2.shatteredNow).toBe(true);
      expect(cover.integrity).toBe('shattered');
      expect(cover.solid).toBe(true);
      expect(state.events.some((e) => e.type === 'coverShattered')).toBe(true);

      // Third hit: destroys cover (cumulative 110 > 100)
      state.events.length = 0;
      const hit3 = damageCover(state, 'crate_1', 30);
      expect(hit3.destroyed).toBe(true);
      expect(cover.hp).toBe(0);
      expect(cover.integrity).toBe('destroyed');
      expect(cover.solid).toBe(false);
      expect(cover.blocksLos).toBe(false);
      expect(cover.blocksProjectiles).toBe(false);

      expect(circleCollidesWithCoverOrWall(state, 10, 5.4, 0.4)).toBe(false);
      expect(hasLineOfSight(state, 5, 5, 15, 5)).toBe(true);

      expect(state.events.some((e) => e.type === 'coverDestroyed')).toBe(true);
      const debrisEv = state.events.find((e) => e.type === 'debrisDispersed');
      expect(debrisEv).toBeDefined();
      if (debrisEv && debrisEv.type === 'debrisDispersed') {
        expect(debrisEv.pieces.length).toBe(COVER_TIER_SPECS.industrial_crate.debrisCount);
      }
      expect(state.events.some((e) => e.type === 'paintDrop')).toBe(true);
      expect(state.events.some((e) => e.type === 'lootDrop')).toBe(true);
    });

    it('carries remaining high-penetration projectile damage through destroyed cover with clamped attenuation', () => {
      const state = createTrapSimState({ seed: 7 });
      const cover = addDestructibleCover(state, {
        id: 'crate_low',
        tier: 'industrial_crate',
        x: 10,
        z: 5,
        hp: 20,
      });
      const behind = addTrapUnit(state, { id: 'behind_unit', kind: 'enemy', x: 14, z: 5, hp: 100 });

      const result = resolveProjectileShot(state, {
        id: 'high_caliber_1',
        originX: 4,
        originZ: 5,
        dirX: 1,
        dirZ: 0,
        maxRange: 20,
        damage: 100,
        penetration: 2.0, // Exceeds maxCarryRatio; must clamp to 0.75
        maxCarryRatio: 0.75,
      });

      expect(cover.integrity).toBe('destroyed');
      expect(result.penetratedCoverIds).toEqual(['crate_low']);
      expect(result.hitIds).toEqual(['crate_low', 'behind_unit']);
      // Remaining raw = 100 - 20 = 80; clamped attenuation = 0.75 -> carried = 60
      expect(result.carriedDamage).toBe(60);
      expect(behind.hp).toBe(40);

      const penEv = state.events.find((e) => e.type === 'projectilePenetrated');
      expect(penEv).toBeDefined();
      if (penEv && penEv.type === 'projectilePenetrated') {
        expect(penEv.attenuation).toBe(0.75);
        expect(penEv.carriedDamage).toBe(60);
        expect(penEv.hitUnitIds).toEqual(['behind_unit']);
      }
    });

    it('stops non-penetrating projectiles on cover even when destroyed', () => {
      const state = createTrapSimState({ seed: 7 });
      const cover = addDestructibleCover(state, {
        id: 'crate_stop',
        tier: 'industrial_crate',
        x: 10,
        z: 5,
        hp: 20,
      });
      const behind = addTrapUnit(state, { id: 'behind_unit', kind: 'enemy', x: 14, z: 5, hp: 100 });

      const result = resolveProjectileShot(state, {
        id: 'std_round',
        originX: 4,
        originZ: 5,
        dirX: 1,
        dirZ: 0,
        maxRange: 20,
        damage: 100,
        penetration: 0,
      });

      expect(cover.integrity).toBe('destroyed');
      expect(result.hitIds).toEqual(['crate_stop']);
      expect(result.penetratedCoverIds).toEqual([]);
      expect(result.carriedDamage).toBe(0);
      expect(behind.hp).toBe(100);
    });
  });

  describe('determinism across fixed steps and seeds', () => {
    function runScenario(seed: number) {
      const state = createTrapSimState({ seed, sector: 3 });
      addSlagCanister(state, { id: 's1', x: 8, z: 5 });
      addSlagCanister(state, { id: 's2', x: 10, z: 5 });
      addCoolantConduit(state, { id: 'cc1', x: 6, z: 8 });
      addPressureVent(state, {
        id: 'v1',
        x: 2,
        z: 5,
        dirX: 1,
        dirZ: 0,
        intervalSteps: 30,
        activeSteps: 10,
      });
      addArcPylon(state, { id: 'ap1', ax: 12, az: 2, bx: 12, bz: 8 });
      addDestructibleCover(state, { id: 'cov1', x: 9, z: 6, tier: 'industrial_crate', hp: 40 });
      const u1 = addTrapUnit(state, { id: 'u1', kind: 'player', x: 7, z: 5, hp: 500 });
      addTrapUnit(state, { id: 'u2', kind: 'enemy', x: 13, z: 5, hp: 500 });

      resolveProjectileShot(state, {
        id: 'p1',
        ignoreUnitId: u1.id,
        originX: 4,
        originZ: 5,
        dirX: 1,
        dirZ: 0,
        maxRange: 15,
        damage: 120,
      });
      damageCoolantConduit(state, 'cc1', 100);
      const initEvents = [...state.events];
      const { fuseSteps, chainFuseSteps } = HAZARD_TUNING.slag;
      const stepEvents = stepManyTraps(state, fuseSteps + chainFuseSteps);
      u1.x = 13;
      const crossEvents = stepTrapsAndDestructibles(state);
      return { state, events: [...initEvents, ...stepEvents, ...crossEvents] };
    }

    it('produces identical state and debris/loot events for the same seed', () => {
      const a = runScenario(99);
      const b = runScenario(99);
      expect(a.events.filter((e) => e.type === 'slagDetonated').map((e) => e.canisterId)).toEqual([
        's1',
        's2',
      ]);
      expect(a.events.map((e) => e.type)).toEqual(
        expect.arrayContaining(['debrisDispersed', 'lootDrop', 'arcPylonTriggered']),
      );
      expect(a.events).toEqual(b.events);
      expect(a.state.units).toEqual(b.state.units);
      expect(a.state.covers).toEqual(b.state.covers);
    });

    it('produces distinct deterministic debris scatter vectors for different seeds', () => {
      const s1 = createTrapSimState({ seed: 101 });
      const s2 = createTrapSimState({ seed: 202 });
      addDestructibleCover(s1, { id: 'c', x: 5, z: 5, tier: 'industrial_crate' });
      addDestructibleCover(s2, { id: 'c', x: 5, z: 5, tier: 'industrial_crate' });
      damageCover(s1, 'c', 200);
      damageCover(s2, 'c', 200);
      const d1 = s1.events.find((e) => e.type === 'debrisDispersed');
      const d2 = s2.events.find((e) => e.type === 'debrisDispersed');
      expect(d1).toBeDefined();
      expect(d2).toBeDefined();
      expect(d1).not.toEqual(d2);
    });
  });
});
