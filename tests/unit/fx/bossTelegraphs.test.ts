import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import {
  BOSS_TELEGRAPH_STYLE,
  createBossTelegraphRenderer,
  createSector2BossTelegraphRenderer,
  type Sector2CapstoneTelegraphPatternId,
} from '../../../src/game/view/fx/bossTelegraphs';
import {
  BOSS_PATTERN_IDS,
  type BossPatternId,
  createBossAttackInstance,
} from '../../../src/sim/enemies/bossChoreography';

describe('createBossTelegraphRenderer', () => {
  test('mounts all 4 WebGPU-native telegraph groups cleanly and hides them when idle', () => {
    const scene = new THREE.Scene();
    const renderer = createBossTelegraphRenderer({ resolution: [1280, 720] });
    scene.add(renderer.group);

    expect(scene.children).toContain(renderer.group);
    expect(renderer.group.name).toBe('boss-telegraphs');
    expect(renderer.isActive).toBe(false);
    expect(renderer.activePattern).toBeNull();
    expect(renderer.disposed).toBe(false);
    expect(renderer.lines.length).toBeGreaterThan(0);

    for (const pattern of BOSS_PATTERN_IDS) {
      const patternGroup = renderer.patternGroups[pattern];
      expect(renderer.group.children).toContain(patternGroup);
      expect(patternGroup.visible).toBe(false);

      const patternLines = renderer.getPatternLines(pattern);
      expect(patternLines.length).toBeGreaterThan(0);
      for (const ml of patternLines) {
        expect((ml.line as unknown as { isLine2?: boolean }).isLine2).toBe(true);
        expect((ml.geometry as unknown as { isLineGeometry?: boolean }).isLineGeometry).toBe(true);
        expect(ml.material.isLine2NodeMaterial).toBe(true);
        expect(ml.line.visible).toBe(false);
        expect(ml.resolution.x).toBe(1280);
        expect(ml.resolution.y).toBe(720);
      }
    }

    // Idle update is a safe no-op
    renderer.update(1.5);
    for (const ml of renderer.lines) {
      expect(ml.uniforms.time.value).toBe(0);
    }

    renderer.dispose();
  });

  test('activates and updates each of the 4 End Boss patterns deterministically without material recompiles', () => {
    const renderer = createBossTelegraphRenderer();

    const needsUpdateSpies = renderer.lines.map((ml) => {
      const spy = vi.fn();
      Object.defineProperty(ml.material, 'needsUpdate', {
        set: spy,
        get: () => false,
      });
      return spy;
    });

    const cases: { pattern: BossPatternId; subCount: number; expectedVisible: number }[] = [
      { pattern: 'cleave_sweep', subCount: 3, expectedVisible: 3 },
      { pattern: 'halo_charge', subCount: 4, expectedVisible: 4 },
      { pattern: 'piercing_lance', subCount: 2, expectedVisible: 4 }, // 2 core beams + 2 framing rails
      { pattern: 'ground_fissure', subCount: 3, expectedVisible: 6 }, // 3 primaries + 3 forks
    ];

    for (const item of cases) {
      renderer.activate(item.pattern, {
        originX: 4,
        originZ: -2,
        angle: Math.PI * 0.25,
        subCount: item.subCount,
        seed: 42,
        progress: 0.75,
      });

      expect(renderer.isActive).toBe(true);
      expect(renderer.activePattern).toBe(item.pattern);
      expect(renderer.progress).toBeCloseTo(0.75, 6);

      for (const other of BOSS_PATTERN_IDS) {
        expect(renderer.patternGroups[other].visible).toBe(other === item.pattern);
      }

      const lines = renderer.getPatternLines(item.pattern);
      const visibleLines = lines.filter((ml) => ml.line.visible);
      expect(visibleLines).toHaveLength(item.expectedVisible);

      for (const ml of visibleLines) {
        expect(ml.uniforms.progress.value).toBeCloseTo(0.75, 6);
      }

      renderer.update(0.5);
      const firstPassTime = visibleLines.map((ml) => ml.uniforms.time.value);
      const firstPassOffset = visibleLines.map((ml) => ml.uniforms.dashOffset.value);

      renderer.update(1.25);
      expect(visibleLines.map((ml) => ml.uniforms.time.value)).toEqual(visibleLines.map(() => 1.25));

      // Re-evaluating the same timestamp produces identical state (deterministic)
      renderer.update(0.5);
      expect(visibleLines.map((ml) => ml.uniforms.time.value)).toEqual(firstPassTime);
      expect(visibleLines.map((ml) => ml.uniforms.dashOffset.value)).toEqual(firstPassOffset);
    }

    for (const spy of needsUpdateSpies) {
      expect(spy).not.toHaveBeenCalled();
    }

    renderer.dispose();
  });

  test('halo_charge rings counter-rotate and pulse deterministically around boss core', () => {
    const renderer = createBossTelegraphRenderer({ coreY: 2.2 });
    renderer.activate('halo_charge', {
      originX: -3,
      originZ: 5,
      innerRadiusMeters: 1.5,
      rangeMeters: 6.0,
      subCount: 3,
    });

    expect(renderer.patternGroups.halo_charge.position.x).toBe(-3);
    expect(renderer.patternGroups.halo_charge.position.z).toBe(5);

    const rings = renderer.getPatternLines('halo_charge').filter((ml) => ml.line.visible);
    expect(rings).toHaveLength(3);
    const [ring0, ring1] = rings;
    if (!ring0 || !ring1) throw new Error('expected at least 2 halo rings');

    renderer.update(1.0);
    const rot0 = ring0.line.rotation.y;
    const rot1 = ring1.line.rotation.y;
    const scale0 = ring0.line.scale.x;

    expect(rot0).toBeGreaterThan(0);
    expect(rot1).toBeLessThan(0);
    expect(scale0).not.toBe(1);

    // Deterministic re-evaluation at same time
    renderer.update(2.0);
    renderer.update(1.0);
    expect(ring0.line.rotation.y).toBeCloseTo(rot0, 6);
    expect(ring1.line.rotation.y).toBeCloseTo(rot1, 6);
    expect(ring0.line.scale.x).toBeCloseTo(scale0, 6);

    renderer.dispose();
  });

  test('cleave_sweep uses crimson ribbon palette and piercing_lance renders high-contrast narrow beam lines', () => {
    const renderer = createBossTelegraphRenderer();

    renderer.activate('cleave_sweep', { subCount: 3 });
    const cleaveLines = renderer.getPatternLines('cleave_sweep').filter((ml) => ml.line.visible);
    const [innerCleave, , outerCleave] = cleaveLines;
    if (!innerCleave || !outerCleave) throw new Error('expected 3 cleave ribbons');
    expect(innerCleave.material.color.getHex()).toBe(BOSS_TELEGRAPH_STYLE.cleave.color);
    expect(outerCleave.material.color.getHex()).toBe(BOSS_TELEGRAPH_STYLE.cleave.edgeColor);
    expect(innerCleave.material.worldUnits).toBe(true);
    expect(innerCleave.material.linewidth).toBeGreaterThan(0.15);

    renderer.activate('piercing_lance', { subCount: 1, rangeMeters: 18 });
    const lanceLines = renderer.getPatternLines('piercing_lance').filter((ml) => ml.line.visible);
    expect(lanceLines).toHaveLength(2);
    const [coreLine, railLine] = lanceLines;
    if (!coreLine || !railLine) throw new Error('expected core and rail lance lines');
    expect(coreLine.material.color.getHex()).toBe(BOSS_TELEGRAPH_STYLE.lance.coreColor);
    expect(railLine.material.color.getHex()).toBe(BOSS_TELEGRAPH_STYLE.lance.railColor);
    expect(coreLine.material.linewidth).toBeLessThan(railLine.material.linewidth);
    expect(coreLine.totalLength).toBeCloseTo(18, 4);

    renderer.dispose();
  });

  test('ground_fissure generates branching jagged fracture filaments deterministically per seed', () => {
    const rA = createBossTelegraphRenderer();
    const rB = createBossTelegraphRenderer();

    rA.activate('ground_fissure', { seed: 77, subCount: 3, rangeMeters: 12 });
    rB.activate('ground_fissure', { seed: 77, subCount: 3, rangeMeters: 12 });

    const linesA = rA.getPatternLines('ground_fissure').filter((ml) => ml.line.visible);
    const linesB = rB.getPatternLines('ground_fissure').filter((ml) => ml.line.visible);
    expect(linesA).toHaveLength(6);

    for (let i = 0; i < linesA.length; i++) {
      const lineA = linesA[i];
      const lineB = linesB[i];
      if (!lineA || !lineB) throw new Error('expected matching fissure lines');
      const startA = lineA.geometry.getAttribute('instanceStart');
      const startB = lineB.geometry.getAttribute('instanceStart');
      expect(startA.count).toBe(6); // 7 jagged vertices => 6 segments
      expect(Array.from(startA.array as Float32Array)).toEqual(Array.from(startB.array as Float32Array));
      // Jagged polyline must be longer than a straight chord between its endpoints
      const firstX = startA.getX(0);
      const firstZ = startA.getZ(0);
      const endAttr = lineA.geometry.getAttribute('instanceEnd');
      const lastIdx = endAttr.count - 1;
      const chord = Math.hypot(endAttr.getX(lastIdx) - firstX, endAttr.getZ(lastIdx) - firstZ);
      expect(lineA.totalLength).toBeGreaterThan(chord);
    }

    rA.dispose();
    rB.dispose();
  });

  test('syncAttack integrates with BossAttackInstance, updates progress without rebuilding geometry, and clear() hides cleanly', () => {
    const renderer = createBossTelegraphRenderer();
    const attack = createBossAttackInstance('piercing_lance', 3, 99, 4, 2, -5, 10, 7);

    const firstLanceLine = renderer.getPatternLines('piercing_lance')[0];
    if (!firstLanceLine) throw new Error('expected lance line');
    const setPointsSpy = vi.spyOn(firstLanceLine, 'setPoints');

    renderer.syncAttack(attack, 0.25);
    expect(renderer.isActive).toBe(true);
    expect(renderer.activePattern).toBe('piercing_lance');
    expect(renderer.progress).toBeCloseTo(0.25, 6);
    expect(setPointsSpy).toHaveBeenCalledTimes(1);

    // Subsequent frame on the same attack only updates progress (no setPoints rebuild)
    renderer.syncAttack(attack, 0.8);
    expect(renderer.progress).toBeCloseTo(0.8, 6);
    expect(setPointsSpy).toHaveBeenCalledTimes(1);

    // Null attack or clear() hides all primitives cleanly
    renderer.syncAttack(null);
    expect(renderer.isActive).toBe(false);
    expect(renderer.activePattern).toBeNull();
    for (const pattern of BOSS_PATTERN_IDS) {
      expect(renderer.patternGroups[pattern].visible).toBe(false);
    }
    for (const ml of renderer.lines) {
      expect(ml.line.visible).toBe(false);
    }

    // Explicit toggle + clear
    renderer.setPatternVisible('cleave_sweep', true);
    expect(renderer.patternGroups.cleave_sweep.visible).toBe(true);
    renderer.clear();
    expect(renderer.patternGroups.cleave_sweep.visible).toBe(false);
    expect(renderer.progress).toBe(0);

    renderer.dispose();
  });

  test('resize and dispose manage viewport resolution and free every geometry and material with zero leaks', () => {
    const scene = new THREE.Scene();
    const renderer = createBossTelegraphRenderer();
    scene.add(renderer.group);

    renderer.resize(1920, 1080);
    for (const ml of renderer.lines) {
      expect(ml.resolution.x).toBe(1920);
      expect(ml.resolution.y).toBe(1080);
    }

    const geoSpies = renderer.lines.map((ml) => vi.spyOn(ml.geometry, 'dispose'));
    const matSpies = renderer.lines.map((ml) => vi.spyOn(ml.material, 'dispose'));

    renderer.activate('ground_fissure');
    renderer.dispose();

    expect(renderer.disposed).toBe(true);
    expect(renderer.isActive).toBe(false);
    expect(renderer.activePattern).toBeNull();
    expect(scene.children).not.toContain(renderer.group);
    expect(renderer.group.children).toHaveLength(0);

    for (let i = 0; i < renderer.lines.length; i++) {
      expect(renderer.lines[i]?.disposed).toBe(true);
      expect(geoSpies[i]).toHaveBeenCalledTimes(1);
      expect(matSpies[i]).toHaveBeenCalledTimes(1);
    }

    // Idempotent second dispose and safe post-dispose calls
    renderer.dispose();
    renderer.activate('cleave_sweep');
    renderer.syncAttack(createBossAttackInstance('halo_charge', 1, 1, 0, 0, 0, 5, 5));
    renderer.setProgress(0.5);
    renderer.setPatternVisible('halo_charge', true);
    renderer.resize(800, 600);
    renderer.update(5);
    renderer.clear();

    expect(renderer.isActive).toBe(false);
    for (let i = 0; i < renderer.lines.length; i++) {
      expect(geoSpies[i]).toHaveBeenCalledTimes(1);
      expect(matSpies[i]).toHaveBeenCalledTimes(1);
    }
  });
});

describe('createSector2BossTelegraphRenderer', () => {
  const directionalPatterns: readonly Sector2CapstoneTelegraphPatternId[] = [
    'sodium_crucible_beam',
    'cobalt_arc_sweep',
    'slag_fissure',
    'rail_barrage',
  ];

  test('aligns directional capstone patterns with atan2(dx, dz): angle=0 aims +Z and angle=PI/2 aims +X', () => {
    const renderer = createSector2BossTelegraphRenderer({ resolution: [1280, 720] });
    const localForward = new THREE.Vector3(0, 0, 1);

    for (const pattern of directionalPatterns) {
      const group = renderer.patternGroups[pattern];

      // dx = 0, dz = 1 -> atan2(0, 1) === 0 -> world +Z (0, 0, 1)
      const anglePlusZ = Math.atan2(0, 1);
      renderer.activate(pattern, { x: 0, z: 0, angle: anglePlusZ, range: 6 });
      group.updateMatrixWorld(true);
      const worldPlusZ = localForward.clone().applyQuaternion(group.quaternion);
      expect(worldPlusZ.x).toBeCloseTo(0, 5);
      expect(worldPlusZ.y).toBeCloseTo(0, 5);
      expect(worldPlusZ.z).toBeCloseTo(1, 5);

      const transformedZ = group.localToWorld(localForward.clone()).normalize();
      expect(transformedZ.x).toBeCloseTo(0, 5);
      expect(transformedZ.z).toBeCloseTo(1, 5);

      // dx = 1, dz = 0 -> atan2(1, 0) === Math.PI / 2 -> world +X (1, 0, 0)
      const anglePlusX = Math.atan2(1, 0);
      renderer.activate(pattern, { x: 0, z: 0, angle: anglePlusX, range: 6 });
      group.updateMatrixWorld(true);
      const worldPlusX = localForward.clone().applyQuaternion(group.quaternion);
      expect(worldPlusX.x).toBeCloseTo(1, 5);
      expect(worldPlusX.y).toBeCloseTo(0, 5);
      expect(worldPlusX.z).toBeCloseTo(0, 5);

      const transformedX = group.localToWorld(localForward.clone()).normalize();
      expect(transformedX.x).toBeCloseTo(1, 5);
      expect(transformedX.z).toBeCloseTo(0, 5);
    }

    renderer.dispose();
  });
});

test('one active cleave step updates the TSL nodes in place without rebuilding the ribbons', () => {
  const renderer = createBossTelegraphRenderer();
  const attack = createBossAttackInstance('cleave_sweep', 3, 99, 4, 2, -5, 10, 7);
  try {
    renderer.syncAttack(attack, 0.25);
    const ribbons = renderer.getPatternLines('cleave_sweep').filter((ml) => ml.line.visible);
    expect(ribbons.length).toBeGreaterThan(0);
    const resources = ribbons.map((ml) => ({
      material: ml.material,
      version: ml.material.version,
      uniforms: ml.uniforms,
      offset: ml.material.offsetNode,
      mask: ml.material.maskNode,
      start: ml.geometry.getAttribute('instanceStart'),
      distance: ml.geometry.getAttribute('instanceDistanceStart'),
      rewrite: vi.spyOn(ml, 'setPoints'),
    }));
    renderer.syncAttack(attack, 0.5);
    renderer.update(1 / 60);
    for (const [i, resource] of resources.entries()) {
      const ml = ribbons[i];
      expect(resource.rewrite).not.toHaveBeenCalled();
      expect(ml?.material).toBeInstanceOf(THREE.Line2NodeMaterial);
      expect(ml?.material).toBe(resource.material);
      expect(ml?.material.version).toBe(resource.version);
      expect(ml?.material.offsetNode).toBe(resource.offset);
      expect(ml?.material.maskNode).toBe(resource.mask);
      expect(ml?.uniforms).toBe(resource.uniforms);
      expect(resource.uniforms.time.value).toBeCloseTo(1 / 60);
      expect(resource.uniforms.progress.value).toBeCloseTo(0.5);
      expect(ml?.geometry.getAttribute('instanceStart')).toBe(resource.start);
      expect(ml?.geometry.getAttribute('instanceDistanceStart')).toBe(resource.distance);
    }
  } finally {
    renderer.dispose();
  }
});
