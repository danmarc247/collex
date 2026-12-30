/** Editable Blender plates. Positions in 10 μm increments, UVs in normalized unsigned shorts. */
import * as THREE from 'three/webgpu';
import data from './atmosphere.kit?raw';

type Film =
  | 'follow'
  | 'drop'
  | 'mist'
  | 'slag'
  | 'vent'
  | 'pylon'
  | 'memory'
  | 'echo'
  | 'jet'
  | 'arc'
  | 'optic'
  | 'shaft'
  | 'shore';
type Part =
  | Film
  | 'stasis'
  | 'silhouette'
  | 'compact'
  | 'deck'
  | 'plain'
  | 'joint'
  | 'fold'
  | 'oculus'
  | 'blind'
  | 'swift'
  | 'screen'
  | 'veil'
  | 'aim'
  | 'centre'
  | 'destination'
  | 'phaseRim'
  | 'phaseField'
  | 'warning'
  | 'warningField'
  | 'pool'
  | 'ventDisc'
  | 'pylonRim'
  | 'nimbus'
  | 'direction'
  | 'stem'
  | 'stop';
const parts: Record<Part, [number[], number[], number[]?]> = JSON.parse(data);
export function plate(key: Part) {
  const [p, index, uv] = parts[key];
  return { xyz: Float32Array.from(p, (v) => v / 100000), index, uv };
}

/** Each instance owns its buffers. Callers rotate, scale or dispose them independently. */
export function volume(key: Part) {
  const { xyz, index, uv } = plate(key);
  const geo = new THREE.BufferGeometry();
  geo.name = key;
  geo.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  geo.setIndex(index);
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from(uv), 2, true));
  geo.computeVertexNormals();
  // Close the normal seam on continuous projections without interpolating across the UV wrap.
  if (uv && ['follow', 'drop', 'mist', 'vent', 'jet', 'arc', 'optic', 'shaft', 'shore'].includes(key)) {
    const n = geo.getAttribute('normal');
    const v = new THREE.Vector3(),
      w = new THREE.Vector3();
    let start = 0;
    for (let i = 0; i < n.count; i++) {
      if (uv[i * 2] === 0) start = i;
      if (uv[i * 2] !== 65535) continue;
      v.fromBufferAttribute(n, start).add(w.fromBufferAttribute(n, i)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      n.setXYZ(start, v.x, v.y, v.z);
    }
  }
  return geo;
}

/** Faceted architecture needs flat normals at reveals and inspection rails. */
export function casting(key: 'blind' | 'oculus' | 'swift') {
  const { xyz, index } = plate(key);
  const coords = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i++) {
    const j = (index[i] as number) * 3;
    coords[3 * i] = xyz[j] as number;
    coords[3 * i + 1] = xyz[j + 1] as number;
    coords[3 * i + 2] = xyz[j + 2] as number;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(coords, 3));
  if (key === 'swift') g.computeVertexNormals();
  return g;
}

export function screenPlate(width: number, height: number) {
  return volume('screen').scale(width, height, 1);
}
