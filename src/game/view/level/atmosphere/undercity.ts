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
import type { TilesetSpec } from '../tilesets';
import type { LevelUniforms } from '../uniforms';

export interface UndercityPart {
  readonly meshes: THREE.Object3D[];
  dispose(): void;
}

export interface UndercityOptions {
  /** Include the instanced megastructure piers (adds 1 draw call; disable on low tier to stay lean). */
  readonly includePiers?: boolean;
}

const PIER_COLORS = [0xffffff, 0xff2442, 0x38f2ff, 0xf2a840] as const;

export function createUndercity(
  level: Level,
  u: LevelUniforms,
  tileset?: TilesetSpec,
  opts?: UndercityOptions,
): UndercityPart {
  if (level.theme === 'reference' || level.theme === 'hub') return { meshes: [], dispose() {} };

  const includePiers = opts?.includePiers ?? true;
  const rand = viewRng(seedOf(level.seed, 913));
  const range = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const meshes: THREE.Object3D[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const margin = 22;
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const cx = worldW * 0.5;
  const cz = worldH * 0.5;

  // 1. Tapered 6-sided HEXAGONAL brutalist megacity monoliths rising out of the abyss.
  if (includePiers) {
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
    // Gunmetal steel micro-towers (ref-39.jpg) or alabaster frosted monoliths in white biomes (ref-40.jpg).
    const baseDark = tileset?.whiteMode
      ? vec3(0.84, 0.85, 0.88).mul(depthFade.mul(0.25).add(0.75))
      : vec3(0.036, 0.048, 0.068).mul(depthFade.mul(0.75).add(0.25));

    mat.colorNode = vec4(baseDark, 1);
    mat.emissiveNode = aTint
      .mul(lit)
      .mul(depthFade)
      .mul(tileset?.whiteMode ? 0.45 : 1.15);
    mat.roughnessNode = float(tileset?.whiteMode ? 0.55 : 0.34);
    mat.metalnessNode = float(tileset?.whiteMode ? 0.1 : 0.68);
    mats.push(mat);

    const inst = new THREE.InstancedMesh(box, mat, count);
    inst.name = 'undercity-piers';
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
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
          if (
            tx >= 0 &&
            tx < level.w &&
            tz >= 0 &&
            tz < level.h &&
            (level.tiles[tz * level.w + tx] ?? 0) > 0
          ) {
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
  }

  // 2. Regional chasm skybox cloud/atmosphere plane below the playfield (ref-02, ref-03, ref-04, ref-20, ref-25, ref-27, ref-29).
  const hazeGeo = new THREE.PlaneGeometry(worldW + margin * 2.5, worldH + margin * 2.5);
  hazeGeo.rotateX(-Math.PI / 2);
  geos.push(hazeGeo);

  const cMode = tileset?.chasmMode ?? 'cobalt_beam';
  const hazeMat = tileset?.whiteMode
    ? new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    : createAdditiveMaterial('undercity-haze');
  hazeMat.name = `undercity-haze-${cMode}`;
  const wp = positionWorld.xz;
  const drift = wp.mul(0.038).add(vec2(u.airTime.mul(0.016), u.airTime.mul(-0.011)));
  // Domain-warped painterly FBM cloud turbulence (ref-02, ref-04).
  const warpX = mx_noise_float(drift.mul(1.3));
  const warpY = mx_noise_float(drift.mul(1.3).add(vec2(5.2, -3.7)));
  const warped = drift.add(vec2(warpX, warpY).mul(0.55));
  const n1 = mx_noise_float(warped).mul(0.5).add(0.5);
  const n2 = mx_noise_float(warped.mul(2.15).add(vec2(7.4, -3.2)))
    .mul(0.5)
    .add(0.5);
  const glow = smoothstep(0.26, 0.84, n1.mul(0.62).add(n2.mul(0.38)));

  let colA = vec3(0.04, 0.2, 0.42);
  let colB = vec3(0.08, 0.45, 0.62);
  let strength = 0.42;
  if (cMode === 'ink_crimson_cyan') {
    // ref-02.jpg: ice-cyan & arterial crimson billowing turbulence.
    colA = vec3(0.58, 0.05, 0.2);
    colB = vec3(0.32, 0.72, 0.78);
    strength = 0.48;
  } else if (cMode === 'sodium_mullion') {
    // ref-04.jpg: sodium-amber & oxidized dark verdigris clouds behind architectural mullions.
    colA = vec3(0.06, 0.18, 0.16);
    colB = vec3(0.65, 0.42, 0.14);
    strength = 0.46;
  } else if (cMode === 'split_astrolabe') {
    // ref-25.jpg: cerulean-violet split against golden-ochre storm clouds.
    colA = vec3(0.14, 0.24, 0.58);
    colB = vec3(0.62, 0.4, 0.12);
    strength = 0.45;
  } else if (cMode === 'amber_bokeh') {
    // ref-29.jpg: molten honey-gold & burnt-amber bokeh.
    colA = vec3(0.38, 0.14, 0.02);
    colB = vec3(0.85, 0.55, 0.08);
    strength = 0.46;
  } else if (cMode === 'synaptic_bokeh') {
    // ref-27.jpg: iridescent cyan/gold/ruby chromatic bokeh orbs.
    colA = vec3(0.08, 0.34, 0.42);
    colB = vec3(0.55, 0.28, 0.14);
    strength = 0.42;
  } else if (cMode === 'white_cloud') {
    // ref-20.jpg: dusty magenta & olive-ochre stippled cloud veil in white space.
    colA = vec3(0.76, 0.52, 0.68);
    colB = vec3(0.72, 0.68, 0.44);
    strength = 0.32;
  } else if (cMode === 'splintered_filaments') {
    // ref-23.jpg: stark cool silver-white wireframe mist.
    colA = vec3(0.14, 0.16, 0.2);
    colB = vec3(0.45, 0.48, 0.54);
    strength = 0.28;
  }
  const mistCol = mix(colA, colB, smoothstep(0.32, 0.72, n2));
  if (cMode === 'sodium_mullion') {
    // Architectural black mullion grid framing the clouds (ref-04.jpg).
    const mx = fract(wp.x.mul(0.075));
    const mz = fract(wp.y.mul(0.075));
    const mullion = smoothstep(0.02, 0.045, mx.min(mx.oneMinus())).mul(
      smoothstep(0.02, 0.045, mz.min(mz.oneMinus())),
    );
    hazeMat.colorNode = vec4(mistCol.mul(glow).mul(mullion).mul(strength), 1);
  } else {
    hazeMat.colorNode = vec4(mistCol.mul(glow).mul(strength), tileset?.whiteMode ? glow.mul(0.35) : 1);
  }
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
