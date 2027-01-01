import * as THREE from 'three/webgpu';
import type { mounts } from '../../contracts/shiftMachines';
import { recolour } from './harmony/finishes';
import type { ZonePalette } from './harmony/zonePalettes';
import { FX } from './kit/partKit';
import { castKit } from './props/propBuilders';

/** Two batches per hub. The level owns both and releases them alongside the wall fittings. */
export function createShiftMachines(
  spots: ReturnType<typeof mounts>,
  material: THREE.Material,
  palette?: ZonePalette,
) {
  const name = spots[0]?.name;
  if (!name) throw Error('Missing outpost machine');
  function batch(key: string) {
    const geometry = castKit(key, FX.NONE);
    if (palette) recolour(geometry, palette);
    // Spill from the built-in work lamp keeps the controls legible on unlit walls.
    const surface = geometry.getAttribute('aSurf');
    for (let i = 0; i < surface.count; i++) {
      if (surface.getX(i) === 0) surface.setX(i, palette?.pale ? 0.045 : 0.22);
    }
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    mesh.name = key;
    return mesh;
  }
  const body = batch(`shift_${name}`);
  const drive = batch(`shift_${name}_drive`);
  const bases = spots.map(({ x, z, yaw }) => {
    const base = new THREE.Matrix4()
      .makeRotationY(yaw)
      .setPosition(x + 0.04 * Math.sin(yaw), 1.38, z + 0.04 * Math.cos(yaw));
    return base;
  });
  const local = new THREE.Matrix4();
  // Compact the two instance lists together when a camera cut hides a supporting wall.

  let lastMask = -1;
  let last = -1;
  function update(time: number, still: boolean, heightAt?: (x: number, z: number) => number) {
    const t = still ? 0 : time;
    let mask = 0;
    for (let i = 0; i < spots.length; i++) {
      const p = spots[i];
      if (p && (!heightAt || heightAt(p.x, p.z) > 1.78)) mask |= 1 << i;
    }
    if (mask !== lastMask) {
      let count = 0;
      for (let i = 0; i < bases.length; i++) {
        const base = bases[i];
        if (!base || !(mask & (1 << i))) continue;
        body.setMatrixAt(count++, base);
      }
      body.count = drive.count = count;
      body.instanceMatrix.needsUpdate = true;
      lastMask = mask;
    } else if (t === last) return;
    last = t;
    let slot = 0;
    for (let i = 0; i < bases.length; i++) {
      const base = bases[i];
      if (!base || !(mask & (1 << i))) continue;
      const phase = t + 2.1 * i;
      switch (name) {
        case 'reader':
          local.makeRotationZ(-phase * 0.68);
          break;
        case 'press':
          local.makeTranslation(0, 0.026 + 0.104 * Math.cos(phase * 1.9), 0);
          break;
        case 'lens':
          local.makeRotationZ(0.9 * Math.sin(phase * 0.72));
          break;
        case 'scanner':
          local.makeTranslation(0, 0.032 + 0.171 * Math.sin(phase * 1.15), 0);
          break;
        case 'gauge':
          local.makeRotationZ(-0.87 + 0.28 * Math.sin(phase * 2) + 0.036 * Math.sin(phase * 12));
          break;
      }
      drive.setMatrixAt(slot++, local.premultiply(base));
    }
    drive.instanceMatrix.needsUpdate = true;
  }
  update(0, false);
  body.computeBoundingSphere();
  drive.computeBoundingSphere();
  if (drive.boundingSphere) drive.boundingSphere.radius += 0.4;
  return { meshes: [body, drive] as const, update };
}
