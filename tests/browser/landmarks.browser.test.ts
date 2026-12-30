import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA } from '../../src/game/camera';
import { TILESET_LANDMARKS } from '../../src/game/view/level/murals';
import {
  createLandmarkAnchor,
  resolveLandmarkGlb,
  SECONDARY_LANDMARKS,
} from '../../src/game/view/level/stations/landmarkAnchor';
import { landmarkHeight } from '../../src/game/view/level/stations/landmarkHeight';
import { TILESETS, type TilesetId } from '../../src/game/view/level/tilesets';
import { buildLevel } from '../../src/sim/level';

const HUBS = ['hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const;
const ZONES = [
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
  'bloom_gallery',
  'triptych_monolith',
  'polarized_prism',
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
] as const;

/** Rebuilt landmarks that carry baked pictures. */
const FIRST = [
  'corroded_noir',
  'subdeck_media',
  'sodium_lightbox',
  'amber_dew',
  'white_void',
  'astrolabe_abyss',
  'projection_sanctuary',
] as const;
const BAKED: readonly (readonly [TilesetId, string])[] = [
  ...FIRST.map((id) => [id, TILESET_LANDMARKS[id].landmarkGlb] as const),
  ['sodium_lightbox', SECONDARY_LANDMARKS.sodium_lightbox ?? ''],
  ['white_void', SECONDARY_LANDMARKS.white_void ?? ''],
];

const PLACES: readonly (readonly [TilesetId, string])[] = [
  ...HUBS.map((id) => [id, TILESET_LANDMARKS[id].landmarkGlb] as const),
  ...ZONES.map((id) => [id, SECONDARY_LANDMARKS[id] ?? ''] as const),
  ['wet_room_finale', TILESET_LANDMARKS.wet_room_finale.landmarkGlb],
  ...FIRST.map((id) => [id, TILESET_LANDMARKS[id].landmarkGlb] as const),
];

/** Floor on which an enemy would be completely behind the landmark, seen by the play camera. */
const MAX_HIDDEN_M2 = 4;
const BODY_HEIGHTS = [0.4, 0.9, 1.5];
const STEP = 0.4;

/** A level of the place whose seed picks the wanted landmark. */
function levelWith(id: TilesetId, glb: string) {
  const hub = HUBS.indexOf(id as (typeof HUBS)[number]);
  for (let seed = 1; seed <= 4; seed++) {
    const level = hub >= 0 ? buildLevel('hub', seed, hub + 1) : buildLevel('foundry', seed, 1);
    if (resolveLandmarkGlb(level, TILESETS[id]) === glb) return level;
  }
  throw new Error(`no seed picks ${glb}`);
}

function hiddenArea(mesh: THREE.Mesh, azimuth: number): number {
  const ray = new THREE.Raycaster();
  const flat = Math.cos(CAMERA.pitch);
  const toCamera = new THREE.Vector3(
    Math.sin(azimuth) * flat,
    Math.sin(CAMERA.pitch),
    Math.cos(azimuth) * flat,
  );
  const from = new THREE.Vector3();
  let hidden = 0;
  for (let x = -5; x <= 5; x += STEP) {
    for (let z = -5; z <= 5; z += STEP) {
      const covered = BODY_HEIGHTS.every((y) => {
        ray.set(from.set(mesh.position.x + x, y, mesh.position.z + z), toCamera);
        return ray.intersectObject(mesh, false).length > 0;
      });
      if (covered) hidden += STEP * STEP;
    }
  }
  return hidden;
}

describe('landmarks', () => {
  test('there are 24', () => expect(new Set(PLACES.map(([, glb]) => glb)).size).toBe(24));

  test.each(PLACES)(
    '%s: loads, is one draw call, stays off the start and hides no enemy group',
    async (id, glb) => {
      expect((await fetch(glb)).headers.get('content-type')).not.toContain('text/html');
      const level = levelWith(id, glb);
      const part = await createLandmarkAnchor(level, TILESETS[id]);
      const mesh = part.mesh;
      if (!mesh) throw new Error(`${glb} was not placed`);
      try {
        expect(mesh.children).toHaveLength(0);
        mesh.geometry.computeBoundingBox();
        expect(mesh.geometry.boundingBox?.min.y).toBeCloseTo(0, 3);
        expect(mesh.geometry.boundingBox?.max.y).toBeCloseTo(landmarkHeight(glb), 1);
        expect(Array.isArray(mesh.material)).toBe(false);
        (mesh.material as THREE.Material).side = THREE.DoubleSide;
        mesh.updateMatrixWorld(true);
        const start = Math.hypot(mesh.position.x - level.start.x, mesh.position.z - level.start.z);
        expect(start).toBeGreaterThanOrEqual(2.5);
        const areas = Array.from({ length: 8 }, (_, i) => hiddenArea(mesh, (i * Math.PI) / 4));
        // The rays do hit the landmark: a point at its middle is covered from some side.
        expect(Math.max(...areas)).toBeGreaterThan(0);
        expect(
          Math.max(...areas),
          `hidden floor in m2: ${areas.map((a) => a.toFixed(1)).join(' ')}`,
        ).toBeLessThan(MAX_HIDDEN_M2);
      } finally {
        part.dispose();
      }
    },
  );
});

/** Lightest minus darkest value of each channel of a picture. */
function spread(map: THREE.Texture | null): number[] {
  if (!map) throw new Error('missing picture');
  const side = 64;
  const canvas = new OffscreenCanvas(side, side);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.drawImage(map.image as CanvasImageSource, 0, 0, side, side);
  const { data } = ctx.getImageData(0, 0, side, side);
  return [0, 1, 2].map((k) => {
    const channel = data.filter((_, i) => i % 4 === k);
    return Math.max(...channel) - Math.min(...channel);
  });
}

// Scenario: Baked centrepiece
test.each(BAKED)('the centrepiece of %s (%s) keeps distinct materials in a single draw', async (id, glb) => {
  const part = await createLandmarkAnchor(levelWith(id, glb), TILESETS[id]);
  try {
    const mesh = part.mesh;
    if (!mesh) throw new Error('missing landmark');
    expect(Array.isArray(mesh.material)).toBe(false);
    const { map, roughnessMap, metalnessMap, emissiveMap, normalMap } =
      mesh.material as THREE.MeshStandardNodeMaterial;
    expect(Math.max(...spread(map)), 'colour').toBeGreaterThan(60);
    expect(spread(roughnessMap)[1], 'roughness').toBeGreaterThan(60);
    expect(spread(metalnessMap)[2], 'metalness').toBeGreaterThan(120);
    expect(Math.max(...spread(emissiveMap)), 'light').toBeGreaterThan(60);
    expect(spread(normalMap)[0], 'relief').toBeGreaterThan(60);
  } finally {
    part.dispose();
  }
});
