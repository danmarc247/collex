/** The wrecks of the four new bodies that fly, on their real parts. openspec: hero-motion. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import type { KitPart, Motion } from '../../../../src/game/view/actors/kits/motion';
import { WRECK, Wreck } from '../../../../src/game/view/actors/reactions/deaths/wreck';
import { feelOf } from '../../../../src/game/view/actors/reactions/feel';
import { FLIERS } from '../../../../src/game/view/actors/stance/fliers';

async function wreckOf(id: string) {
  const bytes = new Uint8Array(await readFile(`public/assets/enemies/crowd/${id}.glb`)).buffer;
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '');
  const parts: KitPart[] = [];
  const shapes: THREE.BufferGeometry[] = [];
  const box = new THREE.Box3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { local, motion } = mesh.userData as { local: number[]; motion?: Motion };
    const place = new THREE.Matrix4().fromArray(local);
    parts.push({
      key: String(shapes.length),
      bone: 'body',
      local: place,
      color: new THREE.Color(),
      motion: motion ? { ...motion, axis: new THREE.Vector3(...motion.axis).normalize() } : null,
    });
    shapes.push(mesh.geometry);
    mesh.geometry.computeBoundingBox();
    box.union((mesh.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(place));
  });
  const shapeOf = (p: KitPart) => shapes[Number(p.key)] as THREE.BufferGeometry;
  const wreck = new Wreck(parts, shapeOf, (box.min.y + box.max.y) / 2, box.min.y, feelOf(id)?.fall);
  return (steps: number, left: number, ahead: number) => {
    const crash = { left, ahead, seed: 0.4, calm: false };
    const locals = parts.map(() => new THREE.Matrix4());
    const body = wreck.body(steps, crash, new THREE.Matrix4());
    wreck.pose(steps, crash, 0.5, body, locals);
    return locals.map((m) => body.clone().multiply(m));
  };
}

// Scenario: Wrecks lie on the floor
test.each(Object.keys(FLIERS))(
  '%s ends on the floor, still, whatever side the blow came from',
  async (id) => {
    const at = await wreckOf(id);
    const { scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(new Uint8Array(await readFile(`public/assets/enemies/crowd/${id}.glb`)).buffer, '');
    const shapes: THREE.BufferGeometry[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) shapes.push((o as THREE.Mesh).geometry);
    });
    const v = new THREE.Vector3();
    for (const [left, ahead] of [
      [0.6, -0.8],
      [-1, 0],
      [0, 1],
    ] as const) {
      const end = at(WRECK.over, left, ahead);
      const later = at(80, left, ahead).flatMap((m) => m.elements);
      for (const [i, e] of end.flatMap((m) => m.elements).entries()) expect(later[i]).toBeCloseTo(e, 6);
      let low = Number.POSITIVE_INFINITY;
      for (const [i, g] of shapes.entries()) {
        const p = g.getAttribute('position');
        for (let k = 0; k < p.count; k++)
          low = Math.min(low, v.fromBufferAttribute(p, k).applyMatrix4(end[i] as THREE.Matrix4).y);
      }
      expect(low, `${left} ${ahead}`).toBeGreaterThan(-0.2);
      expect(low, `${left} ${ahead}`).toBeLessThan(0.05);
    }
  },
);
