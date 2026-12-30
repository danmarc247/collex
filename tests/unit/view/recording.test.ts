/** The recorded apparition of K-03: figure sampling on hero bones, tier rules, trigger line, place and palette. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { isLaughLine, isRecordingTier, recordingHue, recordingSpot } from '../../../src/game/view/recording';
import { sampleFigure } from '../../../src/game/view/recording/figure';
import { createSim, destroySim } from '../../../src/sim/create';
import { walkable } from '../../../src/sim/world/nav';

function buildHeroLikeMesh(): THREE.SkinnedMesh {
  const names = [
    'root',
    'hips',
    'chest',
    'head',
    'upperarml',
    'lowerarml',
    'handl',
    'upperarmr',
    'lowerarmr',
    'handr',
  ];
  const positions: [number, number, number][] = [
    [0, 0, 0],
    [0, 0.95, 0],
    [0, 1.35, 0],
    [0, 1.58, 0],
    [0.2, 1.42, 0],
    [0.46, 1.42, 0],
    [0.7, 1.42, 0],
    [-0.2, 1.42, 0],
    [-0.46, 1.42, 0],
    [-0.7, 1.42, 0],
  ];
  const root = new THREE.Group();
  const bones = names.map((n, i) => {
    const b = new THREE.Bone();
    b.name = `k04_${n}`;
    const [x, y, z] = positions[i] ?? [0, 0, 0];
    b.position.set(x, y, z);
    root.add(b);
    return b;
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  // Small box at left hand (index 6) and head (index 3) + feet (index 0) so pose lowers hands & grounded feet stay at 0.
  const box = new THREE.BoxGeometry(0.12, 0.2, 0.12).toNonIndexed();
  const partA = box.clone().translate(0, 0.1, 0);
  const partB = box.clone().translate(0.7, 1.42, 0);
  const partC = box.clone().translate(0, 1.64, 0);
  const count = partA.getAttribute('position').count;
  const total = count * 3;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const col = new Float32Array(total * 3).fill(0.5);
  const pbr = new Float32Array(total * 4);
  const skinIndex = new Uint16Array(total * 4);
  const skinWeight = new Float32Array(total * 4);
  [partA, partB, partC].forEach((part, k) => {
    pos.set(part.getAttribute('position').array as Float32Array, k * count * 3);
    norm.set(part.getAttribute('normal').array as Float32Array, k * count * 3);
    const boneIdx = k === 0 ? 0 : k === 1 ? 6 : 3;
    for (let i = 0; i < count; i++) {
      skinIndex[(k * count + i) * 4] = boneIdx;
      skinWeight[(k * count + i) * 4] = 1;
      pbr[(k * count + i) * 4 + 3] = k === 2 ? 0.4 : 0;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicNodeMaterial());
  root.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
  return mesh;
}

describe('Sampling our own figure', () => {
  test('accepts the k04_ bone names of the hero, lowers the arms from the T-pose and is deterministic', () => {
    const mesh = buildHeroLikeMesh();
    const a = sampleFigure(mesh, 240, 0x4b03);
    const b = sampleFigure(mesh, 240, 0x4b03);
    expect(a.home).toEqual(b.home);
    expect(a.light).toEqual(b.light);
    expect(a.height).toBeGreaterThan(1.5);
    // In bind pose the left hand stood at x = 0.70, y = 1.42; lowered, no sample reaches x > 0.55 at shoulder height.
    let widestAtShoulder = 0;
    for (let i = 0; i < a.count; i++) {
      const x = Math.abs(a.home[i * 3] as number);
      const y = a.home[i * 3 + 1] as number;
      if (y > 1.3) widestAtShoulder = Math.max(widestAtShoulder, x);
    }
    expect(widestAtShoulder).toBeLessThan(0.45);
  });
});

describe('When and where the apparition plays', () => {
  test('only high and ultra tiers draw the splat apparition', () => {
    expect(isRecordingTier('minimal')).toBe(false);
    expect(isRecordingTier('low')).toBe(false);
    expect(isRecordingTier('mid')).toBe(false);
    expect(isRecordingTier('high')).toBe(true);
    expect(isRecordingTier('ultra')).toBe(true);
  });

  test('triggers on Teddy’s unwiped K-03 laugh recording in Chapter 12 and nothing else', () => {
    expect(
      isLaughLine([
        { speaker: 'k04', line: 'Is there one in here they never used?' },
        { speaker: 'dubbing', line: 'Want to hear him laugh?' },
      ]),
    ).toBe(true);
    expect(isLaughLine([{ speaker: 'dubbing', line: 'Cleanest needle drop I’ve had all week, K.' }])).toBe(
      false,
    );
    expect(isLaughLine([{ speaker: 'merchant', line: 'Want to hear him laugh?' }])).toBe(false);
  });

  test('places the figure on walkable floor beside the relay booth in every Outpost, never in a Zone', () => {
    for (let depth = 0; depth < 5; depth++) {
      const sim = createSim({ seed: 7, scene: 'hub', depth, skipPrologue: true } as never);
      const spot = recordingSpot(sim);
      expect(spot).not.toBeNull();
      if (spot) expect(walkable(sim.nav, spot.x, spot.z)).toBe(true);
      destroySim(sim as never);
    }
    const zone = createSim({ seed: 7, scene: 'tenement', depth: 1, skipPrologue: true } as never);
    expect(recordingSpot(zone)).toBeNull();
    destroySim(zone as never);
  });

  test('takes one hue directly from the Zone palette: ink on white ground, accent on dark ground', () => {
    for (const palette of Object.values(ZONE_PALETTES)) {
      const hue = recordingHue(palette);
      expect(hue).toBe(palette.pale ? palette.ink : palette.accent);
    }
  });
});
