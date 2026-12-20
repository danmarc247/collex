import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOSS_MODELS } from '../../../src/game/view/actors/bossModels';
import { ENEMY_ARCHETYPE_GLBS } from '../../../src/game/view/actors/enemyModels';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const REQUIRED_CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit_A', 'Death_A'] as const;

const OPERATOR_GLBS = [
  'public/assets/characters/op_optics_tech.glb',
  'public/assets/characters/op_quartermaster.glb',
  'public/assets/characters/op_telemetry_archivist.glb',
] as const;

function collectAllActorGlbs(): string[] {
  const paths = new Set<string>();

  // 1. All registered enemy archetypes from enemyModels.ts
  for (const arch of Object.values(ENEMY_ARCHETYPE_GLBS)) {
    paths.add(path.join('public', arch.path.replace(/^\//, '')));
  }

  // 2. All enemy GLBs on disk (includes grit_* variants)
  const enemiesDir = path.join(ROOT, 'public/assets/enemies');
  for (const f of fs.readdirSync(enemiesDir)) {
    if (f.endsWith('.glb')) paths.add(`public/assets/enemies/${f}`);
  }

  // 3. All registered boss GLBs from bossModels.ts
  for (const spec of Object.values(BOSS_MODELS)) {
    paths.add(spec.glbPath);
  }

  // 4. All 3 hub operator GLBs
  for (const op of OPERATOR_GLBS) {
    paths.add(op);
  }

  return [...paths].sort();
}

describe('Actor Mesh Rig & Animation Bar (Collex-arb)', () => {
  let io: NodeIO;
  const actorGlbs = collectAllActorGlbs();

  beforeAll(async () => {
    await MeshoptDecoder.ready;
    io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
      'meshopt.decoder': MeshoptDecoder,
    });
  });

  it('covers all enemy, boss, and operator GLBs (>= 37 models)', () => {
    expect(actorGlbs.length).toBeGreaterThanOrEqual(37);
  });

  it.each(actorGlbs)(
    '%s has a valid skeleton, normalized skin weights, and required animation clips',
    async (relPath) => {
      const absPath = path.join(ROOT, relPath);
      expect(fs.existsSync(absPath), `Missing GLB: ${relPath}`).toBe(true);

      const doc = await io.read(absPath);
      const root = doc.getRoot();

      // 1. Skeleton & joints
      const skins = root.listSkins();
      expect(skins.length, `${relPath} must have at least 1 skin`).toBeGreaterThanOrEqual(1);
      const skin = skins[0];
      expect(skin).toBeDefined();
      if (!skin) return;

      const joints = skin.listJoints();
      expect(joints.length, `${relPath} must have >= 5 joints`).toBeGreaterThanOrEqual(5);

      const ibm = skin.getInverseBindMatrices();
      expect(ibm, `${relPath} must have inverseBindMatrices`).not.toBeNull();
      expect(ibm?.getCount()).toBe(joints.length);
      expect(ibm?.getType()).toBe('MAT4');

      // 2. Required animation clips
      const anims = root.listAnimations();
      const clipNames = new Set(anims.map((a) => a.getName()));
      for (const required of REQUIRED_CLIPS) {
        expect(clipNames.has(required), `${relPath} missing animation clip '${required}'`).toBe(true);
      }
      for (const anim of anims) {
        expect(
          anim.listChannels().length,
          `${relPath} clip '${anim.getName()}' has no channels`,
        ).toBeGreaterThan(0);
        expect(
          anim.listSamplers().length,
          `${relPath} clip '${anim.getName()}' has no samplers`,
        ).toBeGreaterThan(0);
      }

      // 3. Every mesh node is skinned and every primitive has valid JOINTS_0 + WEIGHTS_0
      const meshNodes = root.listNodes().filter((n) => n.getMesh() !== null);
      expect(meshNodes.length, `${relPath} must have at least 1 mesh node`).toBeGreaterThan(0);

      for (const node of meshNodes) {
        expect(node.getSkin(), `${relPath} node '${node.getName()}' is missing a skin`).not.toBeNull();
        const mesh = node.getMesh();
        if (!mesh) continue;
        for (const prim of mesh.listPrimitives()) {
          const pos = prim.getAttribute('POSITION');
          const jAttr = prim.getAttribute('JOINTS_0');
          const wAttr = prim.getAttribute('WEIGHTS_0');
          expect(pos, `${relPath} primitive missing POSITION`).not.toBeNull();
          expect(jAttr, `${relPath} primitive missing JOINTS_0`).not.toBeNull();
          expect(wAttr, `${relPath} primitive missing WEIGHTS_0`).not.toBeNull();
          if (!pos || !jAttr || !wAttr) continue;

          expect(jAttr.getCount()).toBe(pos.getCount());
          expect(wAttr.getCount()).toBe(pos.getCount());

          // Spot-check first, middle, and last vertices for valid joint indices and normalized weight sums
          const checkIndices = [0, Math.floor(pos.getCount() / 2), pos.getCount() - 1];
          const jv = [0, 0, 0, 0];
          const wv = [0, 0, 0, 0];
          for (const idx of checkIndices) {
            jAttr.getElement(idx, jv);
            wAttr.getElement(idx, wv);
            let sum = 0;
            for (let k = 0; k < 4; k++) {
              expect(jv[k]).toBeGreaterThanOrEqual(0);
              expect(jv[k]).toBeLessThan(joints.length);
              expect(wv[k]).toBeGreaterThanOrEqual(0);
              sum += wv[k] ?? 0;
            }
            expect(sum).toBeCloseTo(1.0, 3);
          }
        }
      }
    },
  );
});
