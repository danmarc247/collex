/**
 * Undercity abyss: brutalist megastructure piers, distant ventilation shafts and drifting
 * sodium/cyan/magenta mist below the playfield so sectors feel suspended inside a vast
 * nocturnal megacity rather than floating in flat black void.
 *
 * Two draw calls total: one InstancedMesh of piers with procedural lit window slits, and one
 * abyssal haze plane below. Deterministic from level.seed.
 */
import {
  attribute,
  float,
  fract,
  mix,
  mx_noise_float,
  normalLocal,
  positionWorld,
  smoothstep,
  step,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import { hexWorldBounds, worldToHex } from '../../../../sim/hex';
import type { Level } from '../../../../sim/level/schema';
import { seedOf, viewRng } from '../rng';
import type { LevelUniforms } from '../uniforms';

export interface UndercityPart {
  readonly meshes: THREE.Object3D[];
  dispose(): void;
}

const PIER_COLORS = [0xffb347, 0x18e0d0, 0xff2e88, 0x7a3cff] as const;

export function createUndercity(level: Level, u: LevelUniforms): UndercityPart {
  if (level.theme === 'reference') return { meshes: [], dispose() {} };

  const rand = viewRng(seedOf(level.seed, 913));
  const range = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const meshes: THREE.Object3D[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // 1. Tapered 6-sided HEXAGONAL brutalist megacity monoliths rising out of the abyss.
  const margin = 22;
  const count = 72;
  const box = new THREE.CylinderGeometry(0.62, 0.7, 1, 6);
  geos.push(box);

  const tintArr = new Float32Array(count * 3);
  const seedArr = new Float32Array(count);
  const col = new THREE.Color();
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'undercity-piers';

  const aTint = attribute('aPierTint', 'vec3');
  const aSeed = attribute('aPierSeed', 'float');
  const p = positionWorld;
  const isSide = float(1).sub(step(0.5, normalLocal.y.abs()));
  // Fine horizontal window strips and vertical structural bays on distant pier facades.
  const floorBand = smoothstep(0.58, 0.64, fract(p.y.mul(0.85).add(aSeed.mul(3.1))));
  const windowCell = fract(p.x.add(p.z).mul(1.15).add(aSeed.mul(7.3)));
  const windowMask = step(0.32, windowCell).mul(step(windowCell, 0.68));
  const rowHash = fract(
    mx_noise_float(vec2(p.y.mul(0.45).floor(), aSeed.mul(19.7)))
      .mul(4.5)
      .add(0.5),
  );
  const lit = smoothstep(0.72, 0.78, rowHash).mul(floorBand).mul(windowMask).mul(isSide);
  const depthFade = smoothstep(-24, -4.0, p.y);
  const baseDark = vec3(0.028, 0.034, 0.048).mul(depthFade.mul(0.7).add(0.3));

  mat.colorNode = vec4(baseDark, 1);
  mat.emissiveNode = aTint.mul(lit).mul(depthFade).mul(1.05);
  mat.roughnessNode = float(0.85);
  mat.metalnessNode = float(0.2);
  mats.push(mat);

  const inst = new THREE.InstancedMesh(box, mat, count);
  inst.name = 'undercity-piers';
  inst.frustumCulled = false;

  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const dummy = new THREE.Object3D();
  const cx = worldW * 0.5;
  const cz = worldH * 0.5;
  let placed = 0;
  for (let i = 0; i < count * 3 && placed < count; i++) {
    const x = range(-margin, worldW + margin);
    const z = range(-margin, worldH + margin);
    // Keep a narrow chasm between playable sector walls and surrounding undercity piers.
    const { col: gx, row: gz } = worldToHex(x, z);
    let nearPlay = false;
    for (let dz0 = -2; dz0 <= 2 && !nearPlay; dz0++) {
      for (let dx0 = -2; dx0 <= 2; dx0++) {
        const tx = gx + dx0;
        const tz = gz + dz0;
        if (tx >= 0 && tx < level.w && tz >= 0 && tz < level.h && (level.tiles[tz * level.w + tx] ?? 0) > 0) {
          nearPlay = true;
          break;
        }
      }
    }
    const h = nearPlay ? range(9, 14) : range(16, 26);
    const topY = nearPlay ? range(-6.5, -4.2) : range(-4.0, -1.8);
    const w = range(2.4, 6.5);
    const d = range(2.4, 6.5);
    // Keep piers near enough to be seen around the sector perimeter.
    const dx = Math.abs(x - cx) - worldW * 0.5;
    const dz = Math.abs(z - cz) - worldH * 0.5;
    if (dx > margin * 0.9 && dz > margin * 0.9) continue;

    dummy.position.set(x, topY - h * 0.5, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);

    col.setHex(PIER_COLORS[Math.floor(rand() * PIER_COLORS.length)] ?? 0xffb347);
    tintArr[placed * 3] = col.r;
    tintArr[placed * 3 + 1] = col.g;
    tintArr[placed * 3 + 2] = col.b;
    seedArr[placed] = rand();
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  box.setAttribute('aPierTint', new THREE.InstancedBufferAttribute(tintArr, 3));
  box.setAttribute('aPierSeed', new THREE.InstancedBufferAttribute(seedArr, 1));
  meshes.push(inst);

  // 2. Drifting neon undercity mist sheet deep below the playfield.
  const hazeGeo = new THREE.PlaneGeometry(worldW + margin * 2.5, worldH + margin * 2.5);
  hazeGeo.rotateX(-Math.PI / 2);
  geos.push(hazeGeo);

  const hazeMat = createAdditiveMaterial('undercity-haze');
  const wp = positionWorld.xz;
  const drift = wp.mul(0.045).add(vec2(u.airTime.mul(0.018), u.airTime.mul(-0.012)));
  const n1 = mx_noise_float(drift).mul(0.5).add(0.5);
  const n2 = mx_noise_float(drift.mul(2.1).add(vec2(7.4, -3.2)))
    .mul(0.5)
    .add(0.5);
  const glow = smoothstep(0.32, 0.82, n1.mul(0.65).add(n2.mul(0.35)));
  const cyanCol = vec3(0.06, 0.24, 0.28);
  const amberCol = vec3(0.28, 0.14, 0.05);
  const mistCol = mix(cyanCol, amberCol, smoothstep(0.35, 0.72, n2));
  hazeMat.colorNode = mistCol.mul(glow).mul(0.28);
  mats.push(hazeMat);

  const haze = new THREE.Mesh(hazeGeo, hazeMat);
  haze.name = 'undercity-haze';
  haze.position.set(cx, -9.5, cz);
  haze.frustumCulled = false;
  meshes.push(haze);

  return {
    meshes,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
