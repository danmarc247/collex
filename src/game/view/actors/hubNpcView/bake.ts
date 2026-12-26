/** Merges the parts of a body into one geometry, with colour and surface per corner. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

export interface PbrPartStyle {
  readonly color: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly emissive?: number;
  readonly emissiveIntensity?: number;
}

export interface PartPlacement {
  readonly geo: THREE.BufferGeometry;
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
  readonly style?: PbrPartStyle;
}

const tmpPos = new THREE.Vector3();
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpMatrix = new THREE.Matrix4();
const tmpColor = new THREE.Color();
const tmpEmissive = new THREE.Color();

function bakePartGeometry(part: PartPlacement): THREE.BufferGeometry {
  const geo = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
  const rot = part.rotation ?? [0, 0, 0];
  const scale = part.scale ?? [1, 1, 1];
  tmpPos.set(part.position[0], part.position[1], part.position[2]);
  tmpEuler.set(rot[0], rot[1], rot[2]);
  tmpQuat.setFromEuler(tmpEuler);
  tmpScale.set(scale[0], scale[1], scale[2]);
  tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
  geo.applyMatrix4(tmpMatrix);

  if (part.style) {
    const count = geo.attributes.position?.count ?? 0;
    const colors = new Float32Array(count * 3);
    const pbr = new Float32Array(count * 2);
    tmpColor.setHex(part.style.color);
    for (let i = 0; i < count; i++) {
      const cIdx = i * 3;
      colors[cIdx] = tmpColor.r;
      colors[cIdx + 1] = tmpColor.g;
      colors[cIdx + 2] = tmpColor.b;
      const pIdx = i * 2;
      pbr[pIdx] = part.style.roughness;
      pbr[pIdx + 1] = part.style.metalness;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('pbr', new THREE.BufferAttribute(pbr, 2));

    if (part.style.emissive !== undefined) {
      const emissive = new Float32Array(count * 3);
      tmpEmissive.setHex(part.style.emissive);
      const intensity = part.style.emissiveIntensity ?? 1;
      const er = tmpEmissive.r * intensity;
      const eg = tmpEmissive.g * intensity;
      const eb = tmpEmissive.b * intensity;
      for (let i = 0; i < count; i++) {
        const eIdx = i * 3;
        emissive[eIdx] = er;
        emissive[eIdx + 1] = eg;
        emissive[eIdx + 2] = eb;
      }
      geo.setAttribute('emissive', new THREE.BufferAttribute(emissive, 3));
    }
  }

  return geo;
}

export function mergeBakedParts(parts: readonly PartPlacement[], label: string): THREE.BufferGeometry {
  const baked = parts.map(bakePartGeometry);
  try {
    const merged = mergeGeometries(baked, false);
    if (!merged) {
      throw new Error(`hubNpcView: mergeGeometries failed for ${label}`);
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  } finally {
    for (const g of baked) {
      g.dispose();
    }
  }
}
