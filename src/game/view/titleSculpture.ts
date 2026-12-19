/**
 * Live 3D Animated "Splintered Web" Title Screen Sculpture (ref-23.jpg).
 *
 * A breathing, slowly rotating, organically morphing 3D shattered-Voronoi / tensile-web
 * wireframe mass in pure glowing white suspended in pitch-black void, shooting long taut
 * radial structural filaments outward to the viewport perimeter.
 *
 * Pure WebGPU + TSL (LineBasicNodeMaterial / MeshBasicNodeMaterial), 2 draw calls total.
 */
import { float, mx_noise_vec3, positionLocal, sin, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';

export interface TitleSculpture {
  readonly group: THREE.Group;
  update(time: number, pointerX: number, pointerY: number): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTitleSculpture(scene: THREE.Scene): TitleSculpture {
  const group = new THREE.Group();
  group.name = 'title-splintered-web';
  group.visible = false;
  scene.add(group);

  const uTime = uniform(0);
  const rng = mulberry32(0xc011e);

  // 1. Dense organic cellular-web core: displaced multi-shell subdivided icosahedron edges + internal web struts.
  const corePos: number[] = [];
  const shells = [
    { radius: 2.2, detail: 3, squashX: 1.48, squashY: 0.92, squashZ: 1.05, jitter: 0.34 },
    { radius: 1.55, detail: 2, squashX: 1.35, squashY: 0.85, squashZ: 0.95, jitter: 0.28 },
    { radius: 0.95, detail: 2, squashX: 1.2, squashY: 0.9, squashZ: 0.9, jitter: 0.22 },
  ];

  const outerAnchors: THREE.Vector3[] = [];
  for (let si = 0; si < shells.length; si++) {
    const sh = shells[si] as (typeof shells)[number];
    const ico = new THREE.IcosahedronGeometry(sh.radius, sh.detail);
    const p = ico.getAttribute('position');
    const seen = new Map<string, THREE.Vector3>();
    const displaced: THREE.Vector3[] = [];
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const key = `${Math.round(vx * 100)},${Math.round(vy * 100)},${Math.round(vz * 100)}`;
      let v = seen.get(key);
      if (!v) {
        const lump =
          1 +
          0.22 * Math.sin(vx * 1.4 + vy * 1.1) +
          0.16 * Math.cos(vz * 1.8 - vx * 0.9) +
          (rng() - 0.5) * sh.jitter;
        v = new THREE.Vector3(vx * sh.squashX * lump, vy * sh.squashY * lump, vz * sh.squashZ * lump);
        seen.set(key, v);
        if (si === 0 && rng() < 0.22) outerAnchors.push(v);
      }
      displaced.push(v);
    }
    // Emit triangle edges + internal cellular Voronoi-like centroid spokes.
    for (let i = 0; i < displaced.length; i += 3) {
      const a = displaced[i] as THREE.Vector3;
      const b = displaced[i + 1] as THREE.Vector3;
      const c = displaced[i + 2] as THREE.Vector3;
      corePos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      corePos.push(b.x, b.y, b.z, c.x, c.y, c.z);
      corePos.push(c.x, c.y, c.z, a.x, a.y, a.z);
      if (si === 0 && rng() < 0.65) {
        const cx = (a.x + b.x + c.x) / 3;
        const cy = (a.y + b.y + c.y) / 3;
        const cz = (a.z + b.z + c.z) / 3;
        corePos.push(cx, cy, cz, a.x, a.y, a.z);
        corePos.push(cx, cy, cz, b.x, b.y, b.z);
        corePos.push(cx, cy, cz, c.x, c.y, c.z);
      }
    }
    ico.dispose();
  }

  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.Float32BufferAttribute(corePos, 3));

  const coreMat = new THREE.LineBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  coreMat.name = 'title-web-core';
  const breathe = mx_noise_vec3(
    positionLocal.mul(0.55).add(vec3(uTime.mul(0.24), uTime.mul(-0.18), uTime.mul(0.15))),
  );
  const pulse = sin(uTime.mul(0.85).add(positionLocal.length().mul(1.2))).mul(0.06);
  coreMat.positionNode = positionLocal.add(breathe.mul(0.22)).add(positionLocal.mul(pulse));

  const coreLines = new THREE.LineSegments(coreGeo, coreMat);
  coreLines.name = 'title-web-core-lines';
  coreLines.frustumCulled = false;
  group.add(coreLines);

  // 2. Long taut radial tensile filaments shooting out to the viewport edges (ref-23.jpg).
  const rayPos: number[] = [];
  for (let i = 0; i < outerAnchors.length; i++) {
    const a = outerAnchors[i] as THREE.Vector3;
    const dir = a.clone().normalize();
    const far = dir.multiplyScalar(14 + rng() * 12);
    far.x += (rng() - 0.5) * 3.5;
    far.y += (rng() - 0.5) * 2.5;
    rayPos.push(a.x, a.y, a.z, far.x, far.y, far.z);
    // Secondary bifurcating tension thread.
    if (rng() < 0.45) {
      const mid = a.clone().lerp(far, 0.28 + rng() * 0.25);
      const fork = far
        .clone()
        .add(new THREE.Vector3((rng() - 0.5) * 6, (rng() - 0.5) * 6, (rng() - 0.5) * 3));
      rayPos.push(mid.x, mid.y, mid.z, fork.x, fork.y, fork.z);
    }
  }
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPos, 3));

  const rayMat = new THREE.LineBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  rayMat.name = 'title-web-rays';
  const rayDrift = mx_noise_vec3(positionLocal.mul(0.22).add(vec3(0, uTime.mul(0.16), uTime.mul(0.12))));
  // Inner anchor moves with core; far edge stays taut.
  const farPin = float(1).div(positionLocal.length().mul(0.25).add(1));
  rayMat.positionNode = positionLocal.add(rayDrift.mul(0.32).mul(farPin));

  const rayLines = new THREE.LineSegments(rayGeo, rayMat);
  rayLines.name = 'title-web-ray-lines';
  rayLines.frustumCulled = false;
  group.add(rayLines);

  let curRotX = 0;
  let curRotY = 0;

  return {
    group,
    update(time, pointerX, pointerY) {
      if (!group.visible) return;
      uTime.value = time;
      const targetY = Math.sin(time * 0.22) * 0.35 + pointerX * 0.35;
      const targetX = Math.cos(time * 0.17) * 0.18 + pointerY * 0.22;
      curRotY += (targetY - curRotY) * 0.06;
      curRotX += (targetX - curRotX) * 0.06;
      group.rotation.set(curRotX, curRotY, Math.sin(time * 0.11) * 0.08);
    },
    setVisible(v) {
      group.visible = v;
    },
    dispose() {
      scene.remove(group);
      coreGeo.dispose();
      coreMat.dispose();
      rayGeo.dispose();
      rayMat.dispose();
    },
  };
}
