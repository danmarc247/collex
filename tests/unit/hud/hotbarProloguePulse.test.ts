import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  createPrologueMarkers,
  PROLOGUE_EXIT_BEACON_MESH_NAME,
} from '../../../src/game/view/level/prologueMarkers';
import { buildPrologueCorridorLevel } from '../../../src/sim/level/prologueCorridor';

describe('Zone 0 East Exit Gate beacon in prologueMarkers', () => {
  test('places vertical cyan MeshStandardNodeMaterial beacon at level.exit, pulses smoothly, and respects reducedMotion', () => {
    const level = buildPrologueCorridorLevel();
    const parent = new THREE.Group();
    const markers = createPrologueMarkers(parent, level);

    try {
      expect(markers.drawCallCount).toBeLessThanOrEqual(3);
      expect(markers.exitBeacon.name).toBe(PROLOGUE_EXIT_BEACON_MESH_NAME);
      const p = markers.exitBeacon.geometry.getAttribute('position');
      expect(p.count / 3).toBeLessThanOrEqual(960);
      const radii = Array.from({ length: p.count }, (_, i) => Math.hypot(p.getY(i), p.getZ(i)));
      expect(Math.min(...radii)).toBeGreaterThan(1.11);
      expect(Math.max(...radii)).toBeLessThan(1.248);
      expect(markers.exitBeacon.position.x).toBeCloseTo(level.exit.x, 4);
      expect(markers.exitBeacon.position.z).toBeCloseTo(level.exit.z, 4);
      expect(markers.exitBeacon.position.y).toBeGreaterThan(0.5);

      const mat = markers.exitBeacon.material as THREE.MeshStandardNodeMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(mat.emissive.getHex()).toBe(0x18e0d0);

      // Animated pulse changes emissiveIntensity over time
      markers.update(0, false);
      const t0 = mat.emissiveIntensity;
      markers.update(0.55, false);
      const t1 = mat.emissiveIntensity;
      expect(t1).not.toBeCloseTo(t0, 3);

      // Reduced motion holds static glow regardless of time
      markers.update(0, true);
      const r0 = mat.emissiveIntensity;
      markers.update(1.2, true);
      const r1 = mat.emissiveIntensity;
      expect(r1).toBe(r0);
    } finally {
      markers.dispose();
    }

    expect(parent.children).toHaveLength(0);
    expect(markers.exitBeacon.parent).toBeNull();
  });
});
