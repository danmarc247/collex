import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  BOSS_MODELS,
  bossSpecForSector,
  bossSpecForTileset,
  cloneBossModel,
} from '../../../src/game/view/actors/bossModels';
import { drawnBossHeight } from '../../../src/game/view/actors/bossSpecs';
import { figureSize } from '../../../src/game/view/actors/tuning';
import { SECTORS, type SectorIndex, TILESET_IDS } from '../../../src/game/view/level/tilesets';

const ROOT = resolve(import.meta.dirname, '../../..');
const BOSSES_DIR = resolve(ROOT, 'public/assets/bosses');

/** Canonical `colors.accent` palette from DESIGN.md. */
const DESIGN_ACCENT_COLORS = new Set([
  0xff2442, // crimson
  0x18e0d0, // cyan
  0xd4f4ff, // iceCyan
  0xffb347, // sodiumAmber
  0xc8a258, // ochre
  0xb088ff, // ultraviolet
]);

const FORBIDDEN_THEATRICAL_TERMS = /\b(cut|take|director|audience|greenroom|stage|film|movie)\b/i;

describe('BOSS_MODELS & bossSpecForTileset', () => {
  test('every one of the 21 tilesets maps to an existing GLB in public/assets/bosses/ with valid height & DESIGN.md accent color', () => {
    expect(TILESET_IDS).toHaveLength(21);

    for (const id of TILESET_IDS) {
      const fromMap = BOSS_MODELS[id];
      const spec = bossSpecForTileset(id);
      expect(spec).toEqual(fromMap);
      expect(spec.glbPath.startsWith('public/assets/bosses/')).toBe(true);
      expect(spec.glbPath.endsWith('.glb')).toBe(true);

      const absPath = resolve(ROOT, spec.glbPath);
      expect(existsSync(absPath), `${id} missing ${absPath}`).toBe(true);

      expect(Number.isFinite(spec.targetHeight)).toBe(true);
      expect(spec.targetHeight, `${id} targetHeight`).toBeGreaterThanOrEqual(2.65);
      expect(spec.targetHeight, `${id} targetHeight`).toBeLessThanOrEqual(3.2);

      expect(
        DESIGN_ACCENT_COLORS.has(spec.accentColor),
        `${id} accentColor 0x${spec.accentColor.toString(16)}`,
      ).toBe(true);
      expect(spec.title.trim().length).toBeGreaterThan(0);
      expect(FORBIDDEN_THEATRICAL_TERMS.test(spec.title)).toBe(false);
    }
  });

  test('SectorIndex 1..5 and wet_room_finale cover all 6 boss GLBs on disk', () => {
    const expectedBySector: Record<Exclude<SectorIndex, 0>, string> = {
      1: 'public/assets/bosses/boss_01_ochre_sovereign.glb',
      2: 'public/assets/bosses/boss_02_cobalt_leviathan.glb',
      3: 'public/assets/bosses/boss_03_chrome_dreadnought.glb',
      4: 'public/assets/bosses/boss_04_ink_colossus.glb',
      5: 'public/assets/bosses/boss_05_masked_wraith.glb',
    };

    const usedGlbs = new Set<string>();
    for (const idx of [1, 2, 3, 4, 5] as const) {
      const spec = BOSS_MODELS[idx];
      expect(spec).toEqual(bossSpecForSector(idx));
      expect(spec.glbPath).toBe(expectedBySector[idx]);
      expect(existsSync(resolve(ROOT, spec.glbPath))).toBe(true);
      usedGlbs.add(spec.glbPath);
    }

    const finaleSpec = bossSpecForTileset('wet_room_finale');
    expect(finaleSpec.glbPath).toBe('public/assets/bosses/boss_06_pale_sovereign.glb');
    expect(BOSS_MODELS.wet_room_finale).toEqual(finaleSpec);
    expect(existsSync(resolve(ROOT, finaleSpec.glbPath))).toBe(true);
    usedGlbs.add(finaleSpec.glbPath);

    const diskGlbs = readdirSync(BOSSES_DIR)
      .filter((f) => f.endsWith('.glb'))
      .map((f) => `public/assets/bosses/${f}`)
      .sort();
    expect([...usedGlbs].sort()).toEqual(diskGlbs);
    expect(diskGlbs).toHaveLength(6);
  });

  test('every Sector hub and zone maps to its own sector boss while finale maps to Pale Sovereign', () => {
    for (const group of SECTORS) {
      const expected = BOSS_MODELS[group.sector];
      expect(bossSpecForTileset(group.hub)).toEqual(expected);
      for (const zone of group.zones) {
        expect(bossSpecForTileset(zone)).toEqual(expected);
      }
      if (group.finale) {
        expect(bossSpecForTileset(group.finale).id).toBe('boss_06_pale_sovereign');
      }
    }
  });
});

/** A boss of one box on one bone. */
function skinnedTemplate() {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const n = geometry.getAttribute('position').count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  const weights = Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const bone = new THREE.Bone();
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardNodeMaterial());
  const root = new THREE.Group();
  root.add(bone, mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([bone]));
  return { mesh, template: { spec: bossSpecForSector(3), root, clips: [], dispose() {} } };
}
const skinnedPart = (copy: THREE.Group) =>
  copy.children.find((c) => c instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;

test('a skinned boss is drawn where its copy stands, not where the template was loaded', () => {
  const { mesh, template } = skinnedTemplate();
  const copy = cloneBossModel(template);
  copy.position.set(20, 0, 30);
  copy.updateMatrixWorld(true);
  const drawn = skinnedPart(copy);
  drawn.skeleton.update();
  const corner = drawn.getVertexPosition(0, new THREE.Vector3()).applyMatrix4(drawn.matrixWorld);
  expect(corner.distanceTo(copy.position)).toBeLessThan(1);
  expect(drawn.geometry).toBe(mesh.geometry);
  expect(drawn.material).toBe(mesh.material);
});

test('a boss that leaves the scene frees the bone textures of its copy and nothing else', () => {
  const { mesh, template } = skinnedTemplate();
  const freed: string[] = [];
  const watch = (m: THREE.SkinnedMesh, name: string) =>
    m.skeleton.computeBoneTexture().boneTexture?.addEventListener('dispose', () => freed.push(name));
  const figure = new THREE.Group();
  const first = cloneBossModel(template);
  const second = cloneBossModel(template);
  figure.add(first, second);
  watch(mesh, 'template');
  watch(skinnedPart(first), 'first');
  watch(skinnedPart(second), 'second');
  mesh.geometry.addEventListener('dispose', () => freed.push('geometry'));

  first.removeFromParent();
  expect(freed).toEqual(['first']);
  expect(skinnedPart(first).skeleton.boneTexture).toBeNull();
});

// "Elite" is what the simulation calls the guard of a floor.
test('Zone boss and guard: the boss of a Zone is drawn at least as large as the guard of a floor', () => {
  for (const spec of Object.values(BOSS_MODELS))
    expect(drawnBossHeight(spec, false), spec.id).toBeGreaterThanOrEqual(drawnBossHeight(spec, true));
  // The stand-in figure, until the model of a boss has loaded.
  expect(figureSize('understudy', false)).toBeGreaterThanOrEqual(figureSize('understudy', true));
});
