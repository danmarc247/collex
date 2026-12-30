import { readdirSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'meshoptimizer';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { castArsenal } from '../../../src/game/view/actors/arsenal/arsenal';
import { ENEMY_WEAPONS, PLAYER_WEAPONS } from '../../../src/game/view/actors/weapons';
import { FINISH, finishesOf, twoFinishes } from '../../../src/game/view/ink/finishes';

/** Every triangle of a file with the numbers its material or its corners give it. */
async function shapes(path: string): Promise<THREE.Mesh[]> {
  const file = readFileSync(path);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '');
  const found: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) found.push(o);
  });
  return found;
}

const files = (folder: string) =>
  readdirSync(folder)
    .filter((f) => f.endsWith('.glb'))
    .map((f) => `${folder}/${f}`);

/** One geometry with the roughness of a file as `finish`. Lamps come out as -1. */
async function listed(path: string): Promise<THREE.BufferGeometry> {
  const position: number[] = [];
  const finish: number[] = [];
  for (const mesh of await shapes(path)) {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const at = g.getAttribute('position');
    const own = g.getAttribute('_finish') ?? g.getAttribute('_pbr');
    const light = g.getAttribute('_emissive');
    const material = mesh.material as THREE.MeshStandardMaterial;
    for (let i = 0; i < at.count; i++) {
      position.push(at.getX(i), at.getY(i), at.getZ(i));
      const lamp = g.hasAttribute('_finish')
        ? own.getZ(i) > 0
        : light
          ? light.getX(i) + light.getY(i) > 0
          : material.emissive.getHex() > 0;
      finish.push(lamp ? -1 : (own?.getX(i) ?? material.roughness));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('finish', new THREE.Float32BufferAttribute(finish, 1));
  return out;
}

const both = (g: THREE.BufferGeometry, name: string, skip: (i: number) => boolean) => {
  const { polished, matt } = finishesOf(twoFinishes(g, { name, skip }), { name, skip });
  // Seen, but never chrome everywhere.
  expect(polished).toBeGreaterThanOrEqual(FINISH.least);
  expect(polished).toBeLessThan(0.5);
  expect(matt).toBeGreaterThanOrEqual(FINISH.least);
};

describe('two finishes', () => {
  // Scenario: Two finishes
  it.each(Object.entries({ ...PLAYER_WEAPONS, ...ENEMY_WEAPONS }))('weapon %s', (_, make) => {
    const g = make();
    const lamp = g.getAttribute('glow');
    both(g, 'pbr', (i) => lamp.getX(i) > 0);
  });

  // Scenario: Two finishes
  it.each([
    ...files('public/assets/enemies/parts'),
    ...files('public/assets/bosses'),
    ...files('public/assets/landmarks'),
  ])('%s', async (path) => {
    const g = await listed(path);
    both(g, 'finish', (i) => g.getAttribute('finish').getX(i) < 0);
  });

  it('leaves everything between the two ends alone', () => {
    const g = castArsenal('mast');
    const before = Float32Array.from(g.getAttribute('pbr').array);
    twoFinishes(g, { name: 'pbr' });
    const after = g.getAttribute('pbr');
    let changed = 0;
    for (let i = 0; i < after.count; i++) if (after.getX(i) !== before[i * 4]) changed++;
    expect(changed).toBeGreaterThan(0);
    expect(changed).toBeLessThan(after.count * 0.6);
  });
});
