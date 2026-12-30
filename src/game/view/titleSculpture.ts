/** Suspension, an indexed cellular web on black. See scripts/blender/suspension.py. */
import { mx_noise_vec3, positionLocal, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import lattice from './suspension.kit?raw';

function buildWeb() {
  const data = new DataView(Uint8Array.from(atob(lattice), (c) => c.charCodeAt(0)).buffer);
  const count = data.getUint16(0, true);
  const positions = new Float32Array(count * 3);
  const light = new Uint8Array(count * 3);
  let offset = 2;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 3; j++) {
      positions[i * 3 + j] = data.getInt16(offset, true) * 0.001;
      offset += 2;
    }
    light.fill(data.getUint8(offset++), i * 3, i * 3 + 3);
  }
  const lines = new Uint16Array((data.byteLength - offset) / 2);
  for (let i = 0; i < lines.length; i++) lines[i] = data.getUint16(offset + i * 2, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(light, 3, true));
  geo.setIndex(new THREE.BufferAttribute(lines, 1));
  const mat = new THREE.LineBasicNodeMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  mat.name = 'title-web-core';
  const time = uniform(0);
  const wave = mx_noise_vec3(
    positionLocal.mul(0.55).add(vec3(time.mul(0.24), time.mul(-0.18), time.mul(0.15))),
  );
  const radius = positionLocal.length();
  const pulse = sin(time.mul(0.85).add(radius.mul(1.2))).mul(0.045);
  const pin = smoothstep(4, 12, radius).oneMinus();
  mat.positionNode = positionLocal.add(wave.mul(0.17).add(positionLocal.mul(pulse)).mul(pin));
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.name = 'title-web-core-lines';
  mesh.frustumCulled = false;
  return { mesh, time };
}

export interface TitleSculpture {
  readonly group: THREE.Group;
  update(time: number, pointerX: number, pointerY: number, calm?: boolean): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

export function createTitleSculpture(scene: THREE.Scene): TitleSculpture {
  const group = new THREE.Group();
  group.name = 'title-splintered-web';
  // Frame the opaque roster with the folds, leaving the central opening behind the text.
  group.scale.set(1.48, 1.46, 1);
  group.position.x = -0.22;
  group.visible = false;
  scene.add(group);
  let web: ReturnType<typeof buildWeb> | undefined;
  let previous: number | undefined;
  return {
    group,
    update(time, x, y, calm = false) {
      if (!group.visible || !web) return;
      if (calm) {
        web.time.value = 0;
        group.rotation.set(0, 0, 0);
        previous = undefined;
        return;
      }
      web.time.value = time;
      const follow = previous === undefined ? 0 : 1 - Math.exp(-3.7 * Math.max(0, time - previous));
      previous = time;
      const targetY = Math.sin(time * 0.22) * 0.35 + x * 0.35;
      const targetX = Math.cos(time * 0.17) * 0.18 + y * 0.22;
      group.rotation.y += (targetY - group.rotation.y) * follow;
      group.rotation.x += (targetX - group.rotation.x) * follow;
      group.rotation.z = Math.sin(time * 0.11) * 0.08;
    },
    setVisible(v) {
      if (v && !web) {
        web = buildWeb();
        group.add(web.mesh);
      }
      if (!v) previous = undefined;
      group.visible = v;
    },
    dispose() {
      scene.remove(group);
      web?.mesh.geometry.dispose();
      web?.mesh.material.dispose();
    },
  };
}
