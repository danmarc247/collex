import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { type EnemyBarView, MAX_NAMEPLATE_RANGE_M } from '../../../src/game/hud/floats';
import { createHudSync, HUD_SYNC } from '../../../src/game/hudSync';
import { createSim, destroySim } from '../../../src/sim/create';
import { setEnemyLiveState } from '../../../src/sim/systems/combat';
import { Drop, Enemy, Health, Position } from '../../../src/sim/traits';

function setupRigAt(focus: { x: number; z: number }) {
  const rig = createCameraRig(1);
  rig.snap(focus.x, focus.z);
  rig.camera.aspect = 1280 / 720;
  rig.camera.updateProjectionMatrix();
  rig.camera.updateMatrixWorld(true);
  return rig;
}

describe('hudSync live enemy nameplates & loot label IDs (PT-02)', () => {
  test('projects full-HP common enemies within 14m with pct=100, spawnLevel, and distance, excluding >14m', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const rig = setupRigAt(focus);
      const sync = createHudSync(new THREE.Vector3());
      const vp = { w: 1280, h: 720 };

      // Full-HP common enemy 6m away (awake)
      const nearCommon = sim.world.spawn(
        Enemy({ kind: 'standin', elite: false, level: 2, awake: true, state: 'chase' }),
        Position({ x: focus.x + 6, z: focus.z }),
        Health({ hp: 40, max: 40 }),
      );
      setEnemyLiveState(sim.world, nearCommon, {
        spawnLevel: 4,
        frozenAtSpawn: true,
        role: 'common',
        category: 'common',
        affixes: [],
        strippedByAntiClump: false,
        affixHpMult: 1,
        affixDamageMult: 1,
        affixSpeedMult: 1,
        affixArmorBonus: 0,
        baseHpMult: 1,
      });

      // Full-HP common enemy 11m away (not yet awake, still inside 14m nameplate range)
      const idleInRange = sim.world.spawn(
        Enemy({ kind: 'runner', elite: false, level: 3, awake: false, state: 'idle' }),
        Position({ x: focus.x, z: focus.z + 11 }),
        Health({ hp: 25, max: 25 }),
      );

      // Full-HP common enemy beyond 14m (15m away -> must be excluded)
      const farEnemy = sim.world.spawn(
        Enemy({ kind: 'standin', elite: false, level: 3, awake: true, state: 'chase' }),
        Position({ x: focus.x + 15, z: focus.z }),
        Health({ hp: 40, max: 40 }),
      );

      const patch = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const bars = (patch.enemyBars ?? []) as EnemyBarView[];

      const nearBar = bars.find((b) => b.id === (nearCommon as number));
      expect(nearBar).toBeDefined();
      expect(nearBar?.pct).toBe(100);
      expect(nearBar?.spawnLevel).toBe(4);
      expect(nearBar?.level).toBe(4);
      expect(nearBar?.distance).toBeCloseTo(6, 4);
      expect(nearBar?.hasEnergy).toBe(false);
      expect(nearBar?.energyPct).toBeUndefined();

      const idleBar = bars.find((b) => b.id === (idleInRange as number));
      expect(idleBar).toBeDefined();
      expect(idleBar?.pct).toBe(100);
      expect(idleBar?.spawnLevel).toBe(3);
      expect(idleBar?.distance).toBeCloseTo(11, 4);

      const farBar = bars.find((b) => b.id === (farEnemy as number));
      expect(farBar).toBeUndefined();
      expect(HUD_SYNC.enemyBarRange).toBe(MAX_NAMEPLATE_RANGE_M);
    } finally {
      destroySim(sim);
    }
  });

  test('populates energy bars for casters, shielded enemies, and bosses, and resets pooled entries cleanly', () => {
    const sim = createSim({ seed: 11, scene: 'hub' });
    try {
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const rig = setupRigAt(focus);
      const sync = createHudSync(new THREE.Vector3());
      const vp = { w: 1280, h: 720 };

      const caster = sim.world.spawn(
        Enemy({ kind: 'heretic', elite: false, level: 5, awake: true, state: 'chase', attackCooldown: 45 }),
        Position({ x: focus.x + 4, z: focus.z }),
        Health({ hp: 30, max: 30 }),
      );

      const shielded = sim.world.spawn(
        Enemy({ kind: 'enforcer', elite: true, level: 6, awake: true, state: 'chase', attackCooldown: 0 }),
        Position({ x: focus.x - 4, z: focus.z }),
        Health({ hp: 100, max: 200 }),
      );
      setEnemyLiveState(sim.world, shielded, {
        spawnLevel: 6,
        frozenAtSpawn: true,
        role: 'elite',
        category: 'rare',
        affixes: ['shield_projector'],
        strippedByAntiClump: false,
        affixHpMult: 1,
        affixDamageMult: 1,
        affixSpeedMult: 1,
        affixArmorBonus: 0,
        baseHpMult: 1,
      });

      const patch1 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const bars1 = (patch1.enemyBars ?? []) as EnemyBarView[];
      const casterBar = bars1.find((b) => b.id === (caster as number));
      const shieldedBar = bars1.find((b) => b.id === (shielded as number));

      expect(casterBar?.hasEnergy).toBe(true);
      expect(casterBar?.energyPct).toBe(50); // heretic cooldown is 90; 45 remaining => 50%
      expect(shieldedBar?.hasEnergy).toBe(true);
      expect(shieldedBar?.energyPct).toBe(100);
      expect(shieldedBar?.pct).toBe(50);

      // Remove caster/shielded and spawn a plain melee enemy to verify pool cleanup removes stale energyPct
      caster.destroy();
      shielded.destroy();
      const plain = sim.world.spawn(
        Enemy({ kind: 'standin', elite: false, level: 2, awake: true, state: 'chase' }),
        Position({ x: focus.x + 3, z: focus.z }),
        Health({ hp: 22, max: 22 }),
      );

      const patch2 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const bars2 = (patch2.enemyBars ?? []) as EnemyBarView[];
      const plainBar = bars2.find((b) => b.id === (plain as number));
      expect(plainBar).toBeDefined();
      expect(plainBar?.hasEnergy).toBe(false);
      expect(plainBar?.energyPct).toBeUndefined();
    } finally {
      destroySim(sim);
    }
  });

  test('always projects boss even when enemyNameplates is disabled, and raises candidate cap to 24', () => {
    const sim = createSim({ seed: 19, scene: 'hub' });
    try {
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const rig = setupRigAt(focus);
      const vp = { w: 1280, h: 720 };

      // Spawn 26 full-HP common enemies within 14m
      for (let i = 0; i < 26; i++) {
        const angle = (i / 26) * Math.PI * 2;
        sim.world.spawn(
          Enemy({ kind: 'standin', elite: false, level: 2, awake: true, state: 'chase' }),
          Position({ x: focus.x + Math.cos(angle) * 5, z: focus.z + Math.sin(angle) * 5 }),
          Health({ hp: 20, max: 20 }),
        );
      }

      // Also spawn an awake boss
      const boss = sim.world.spawn(
        Enemy({ kind: 'understudy', elite: false, level: 7, awake: true, state: 'chase' }),
        Position({ x: focus.x + 8, z: focus.z }),
        Health({ hp: 1400, max: 1400 }),
      );

      let enabled = true;
      const sync = createHudSync(new THREE.Vector3(), {
        getEnemyNameplatesEnabled: () => enabled,
      });

      const patchOn = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const barsOn = (patchOn.enemyBars ?? []) as EnemyBarView[];
      // 24 non-boss candidates + 1 boss always projected
      expect(barsOn.filter((b) => !b.boss).length).toBe(24);
      expect(barsOn.some((b) => b.id === (boss as number) && b.boss)).toBe(true);

      // Toggle nameplates OFF: non-boss bars are suppressed, boss stays projected
      enabled = false;
      const patchOff = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const barsOff = (patchOff.enemyBars ?? []) as EnemyBarView[];
      expect(barsOff.length).toBe(1);
      expect(barsOff[0]?.id).toBe(boss as number);
      expect(barsOff[0]?.boss).toBe(true);
      expect(barsOff[0]?.hasEnergy).toBe(true);
    } finally {
      destroySim(sim);
    }
  });

  test('projected loot labels carry the exact Drop entity id for click-to-pickup dispatch', () => {
    const sim = createSim({ seed: 23, scene: 'hub' });
    try {
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const rig = setupRigAt(focus);
      const sync = createHudSync(new THREE.Vector3());
      const vp = { w: 1280, h: 720 };

      const dropEntity = sim.world.spawn(
        Drop({
          what: 'item',
          amount: 1,
          tier: 3,
          item: {
            id: 999,
            kind: 'weapon',
            base: 'arc_baton',
            name: 'Calibration Baton',
            tier: 3,
            level: 4,
            weaponClass: 'baton',
            stats: {},
            affixes: [],
            effects: [],
            sockets: null,
            calibration: 0,
            flavor: '',
            value: 50,
          },
          age: 10,
        }),
        Position({ x: focus.x + 2, z: focus.z + 1 }),
      );

      const patch = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const label = (patch.loot ?? []).find((l) => l.name === 'Calibration Baton');
      expect(label).toBeDefined();
      expect(label?.id).toBe(dropEntity as number);
    } finally {
      destroySim(sim);
    }
  });
});
