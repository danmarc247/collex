import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createSector1EnemyViewPool,
  ELITE_AFFIX_RIM_COLORS,
  ELITE_VISUAL_SCALE,
  type EnemyViewEntry,
  MAX_SECTOR1_ENEMY_DRAW_CALLS,
} from '../../../src/game/view/actors/enemyView';
import {
  createSector1EnemySim,
  destroySector1EnemySim,
  type Sector1EnemySim,
  snapshot,
  spawnEnemy,
} from '../../../src/sim/enemies/enemySystem';
import {
  AFFIX_DEFS,
  AFFIX_IDS,
  type AffixId,
  ENEMY_ROSTER,
  SECTOR1_ENEMY_KINDS,
  type Sector1EnemyKind,
} from '../../../src/sim/enemies/roster';

const liveSims: Sector1EnemySim[] = [];

function makeSim(seed = 7): Sector1EnemySim {
  const sim = createSector1EnemySim({ seed });
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const sim of liveSims.splice(0)) {
    destroySector1EnemySim(sim);
  }
});

describe('enemyView — three/webgpu-only import hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three or WebGLRenderer references', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/actors/enemyView.ts');
    const source = readFileSync(sourcePath, 'utf8');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports).toHaveLength(1);
    expect(threeImports[0]).toMatch(/from ['"]three\/webgpu['"]/);

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
  });
});

describe('ELITE_AFFIX_RIM_COLORS', () => {
  test('maps all 6 Sector 01 affixes to distinct high-contrast emissive hex colors', () => {
    expect(Object.keys(ELITE_AFFIX_RIM_COLORS).sort()).toEqual([...AFFIX_IDS].sort());

    const uniqueColors = new Set<number>();
    for (const id of AFFIX_IDS) {
      const hex = ELITE_AFFIX_RIM_COLORS[id];
      expect(Number.isInteger(hex)).toBe(true);
      expect(hex).toBeGreaterThan(0);
      expect(hex).toBeLessThanOrEqual(0xffffff);
      expect(hex).toBe(Number.parseInt(AFFIX_DEFS[id].rimColor.slice(1), 16));
      uniqueColors.add(hex);
    }

    expect(uniqueColors.size).toBe(6);
  });
});

describe('createSector1EnemyViewPool — 5 archetype InstancedMesh batches', () => {
  test('initializes one InstancedMesh batch per Sector 01 archetype plus elite rim batch', () => {
    const parent = new THREE.Group();
    const pool = createSector1EnemyViewPool(64, parent);

    expect(parent.children).toContain(pool.group);
    expect(pool.maxEnemies).toBe(64);
    expect(pool.activeDrawCalls()).toBe(0);
    expect(pool.activeInstanceCount()).toBe(0);

    for (const kind of SECTOR1_ENEMY_KINDS) {
      const batch = pool.batches[kind];
      expect(batch).toBeInstanceOf(THREE.InstancedMesh);
      expect(batch.count).toBe(0);
      expect(batch.visible).toBe(false);
      expect(batch.geometry).toBeInstanceOf(THREE.BufferGeometry);
      expect(batch.geometry.attributes.position?.count).toBeGreaterThan(0);
      expect(batch.geometry.attributes.normal?.count).toBeGreaterThan(0);
      expect(batch.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(batch.instanceColor).not.toBeNull();
    }

    expect(pool.eliteRimBatch).toBeInstanceOf(THREE.InstancedMesh);
    expect(pool.eliteRimBatch.count).toBe(0);
    expect(pool.eliteRimBatch.visible).toBe(false);
    expect(pool.eliteRimBatch.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    pool.dispose();
  });

  test('applies 1.2x scale and affix rim-color tint via setColorAt for elites vs 1.0x for common', () => {
    const pool = createSector1EnemyViewPool(32);

    const enemies: EnemyViewEntry[] = [
      { id: 1, kind: 'standin', state: 'pursuing', x: 2, z: -3, vx: 1, vz: 0, elite: false },
      {
        id: 2,
        kind: 'standin',
        state: 'pursuing',
        x: -4,
        z: 5,
        vx: 0,
        vz: 1,
        elite: true,
        affixId: 'thermal_slag',
      },
      {
        id: 3,
        kind: 'heretic',
        state: 'windup',
        x: 7,
        z: 8,
        elite: true,
        affix: 'Pack Commander',
        telegraphing: true,
      },
    ];

    pool.sync(enemies);

    const mtx = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();

    // Common standin: 1.0x scale and base roster color
    expect(pool.batches.standin.count).toBe(2);
    pool.batches.standin.getMatrixAt(0, mtx);
    mtx.decompose(pos, quat, scale);
    expect(pos.x).toBeCloseTo(2);
    expect(pos.z).toBeCloseTo(-3);
    expect(scale.x).toBeCloseTo(1);
    expect(scale.y).toBeCloseTo(1);
    expect(scale.z).toBeCloseTo(1);
    pool.batches.standin.getColorAt(0, color);
    expect(color.getHex()).toBe(new THREE.Color(ENEMY_ROSTER.standin.baseColor).getHex());

    // Elite thermal_slag standin: 1.2x scale and thermal_slag rim color
    pool.batches.standin.getMatrixAt(1, mtx);
    mtx.decompose(pos, quat, scale);
    expect(pos.x).toBeCloseTo(-4);
    expect(pos.z).toBeCloseTo(5);
    expect(scale.x).toBeCloseTo(ELITE_VISUAL_SCALE);
    expect(scale.y).toBeCloseTo(ELITE_VISUAL_SCALE);
    expect(scale.z).toBeCloseTo(ELITE_VISUAL_SCALE);
    pool.batches.standin.getColorAt(1, color);
    expect(color.getHex()).toBe(ELITE_AFFIX_RIM_COLORS.thermal_slag);

    // Elite heretic resolved via display name 'Pack Commander'
    expect(pool.batches.heretic.count).toBe(1);
    pool.batches.heretic.getMatrixAt(0, mtx);
    mtx.decompose(pos, quat, scale);
    expect(scale.x).toBeCloseTo(ELITE_VISUAL_SCALE);
    pool.batches.heretic.getColorAt(0, color);
    expect(color.getHex()).toBe(ELITE_AFFIX_RIM_COLORS.pack_commander);

    // Elite rim halo batch contains both elites with matching affix colors
    expect(pool.eliteRimBatch.count).toBe(2);
    pool.eliteRimBatch.getColorAt(0, color);
    expect(color.getHex()).toBe(ELITE_AFFIX_RIM_COLORS.thermal_slag);
    pool.eliteRimBatch.getColorAt(1, color);
    expect(color.getHex()).toBe(ELITE_AFFIX_RIM_COLORS.pack_commander);

    pool.dispose();
  });

  test('verifies all 6 affix rim colors from real ECS simulation snapshots and skips dead enemies', () => {
    const sim = makeSim(19);
    for (let i = 0; i < AFFIX_IDS.length; i++) {
      const affixId = AFFIX_IDS[i] as AffixId;
      const kind = SECTOR1_ENEMY_KINDS[i % SECTOR1_ENEMY_KINDS.length] as Sector1EnemyKind;
      spawnEnemy(sim, { kind, x: i * 2, z: 1, elite: true, affix: affixId });
    }
    spawnEnemy(sim, { kind: 'runner', x: 99, z: 99 });
    const snapBefore = snapshot(sim);
    const withDead: EnemyViewEntry[] = snapBefore.enemies.map((e) =>
      e.kind === 'runner' && e.x === 99 ? { ...e, state: 'dead' } : e,
    );

    const pool = createSector1EnemyViewPool(32);
    pool.sync(withDead);

    expect(pool.activeInstanceCount()).toBe(AFFIX_IDS.length);
    expect(pool.eliteRimBatch.count).toBe(AFFIX_IDS.length);

    const outColor = new THREE.Color();
    for (const [i, affixId] of AFFIX_IDS.entries()) {
      pool.eliteRimBatch.getColorAt(i, outColor);
      expect(outColor.getHex()).toBe(ELITE_AFFIX_RIM_COLORS[affixId]);
    }

    pool.dispose();
  });

  test('renders 40 mixed enemies in <= 10 draw calls with zero per-frame allocations and read-only input', () => {
    const pool = createSector1EnemyViewPool(64);
    const enemies: EnemyViewEntry[] = [];
    for (let i = 0; i < 40; i++) {
      const kind = SECTOR1_ENEMY_KINDS[i % SECTOR1_ENEMY_KINDS.length] as Sector1EnemyKind;
      const isElite = i % 5 === 0;
      const affixId = isElite ? AFFIX_IDS[(i / 5) % AFFIX_IDS.length] : null;
      enemies.push(
        Object.freeze({
          id: i + 1,
          kind,
          state: 'pursuing',
          x: (i % 8) * 2 - 7,
          z: Math.floor(i / 8) * 2 - 4,
          vx: 0.5,
          vz: -0.25,
          elite: isElite,
          affixId,
        }),
      );
    }
    const frozenEnemies = Object.freeze(enemies);

    const addSpy = vi.spyOn(pool.group, 'add');
    const removeSpy = vi.spyOn(pool.group, 'remove');
    const clearSpy = vi.spyOn(pool.group, 'clear');
    const geoAttrSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'setAttribute');

    pool.sync(frozenEnemies);

    expect(pool.activeInstanceCount()).toBe(40);
    expect(pool.activeDrawCalls()).toBeLessThanOrEqual(MAX_SECTOR1_ENEMY_DRAW_CALLS);
    expect(pool.activeDrawCalls()).toBe(6);

    // Repeat sync across 20 frames: zero scene-graph mutations or geometry attribute allocations.
    for (let frame = 0; frame < 20; frame++) {
      pool.sync(frozenEnemies);
    }
    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(geoAttrSpy).not.toHaveBeenCalled();

    // Clearing enemies drops active draw calls to 0.
    pool.sync([]);
    expect(pool.activeInstanceCount()).toBe(0);
    expect(pool.activeDrawCalls()).toBe(0);

    pool.dispose();
  });

  test('cleanly disposes all geometries, materials, and InstancedMeshes and detaches from parent', () => {
    const parent = new THREE.Group();
    const pool = createSector1EnemyViewPool(16, parent);

    pool.sync([
      { id: 1, kind: 'standin', x: 0, z: 0, elite: true, affixId: 'arc_conductor' },
      { id: 2, kind: 'drone', x: 3, z: 3 },
    ]);
    expect(pool.activeDrawCalls()).toBe(3);

    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDisposeSpy = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');
    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');

    pool.dispose();

    expect(parent.children).not.toContain(pool.group);
    expect(pool.group.children).toHaveLength(0);
    expect(pool.activeDrawCalls()).toBe(0);
    expect(pool.activeInstanceCount()).toBe(0);
    expect(geoDisposeSpy).toHaveBeenCalledTimes(6);
    expect(matDisposeSpy).toHaveBeenCalledTimes(6);
    expect(instDisposeSpy).toHaveBeenCalledTimes(6);

    // Post-dispose sync & second dispose are safe no-ops.
    pool.sync([{ id: 3, kind: 'enforcer', x: 1, z: 1 }]);
    expect(pool.activeDrawCalls()).toBe(0);
    pool.dispose();
    expect(geoDisposeSpy).toHaveBeenCalledTimes(6);
  });
});
