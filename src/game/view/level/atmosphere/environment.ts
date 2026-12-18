/**
 * Neon environment: a tiny generated scene of coloured emissive panels in the dark, prefiltered
 * once with PMREM and used as scene.environment, so wet and glossy surfaces pick up cyan,
 * magenta, sodium and ultraviolet reflections without any HDRI download.
 */
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ATMOSPHERE, PALETTE } from '../tuning';

interface Panel {
  color: number;
  strength: number;
  pos: [number, number, number];
  size: [number, number];
}

const PANELS: Panel[] = [
  { color: PALETTE.sodium, strength: 2, pos: [-6, 7, -4], size: [5, 2] },
  { color: PALETTE.cyan, strength: 3, pos: [7, 3, 2], size: [1.5, 4] },
  { color: PALETTE.magenta, strength: 3, pos: [-7, 2.5, 5], size: [2, 3] },
  { color: PALETTE.ultraviolet, strength: 2.5, pos: [3, 2, -8], size: [4, 1.2] },
  { color: PALETTE.crimson, strength: 2, pos: [2, 1.5, 8], size: [3, 0.8] },
  { color: 0x2a3a58, strength: 0.6, pos: [0, 9, 0], size: [18, 18] },
];

/** Gain on the night-street HDRI when it is wrapped around the neon panels. */
const HDRI_GAIN = 0.85;

/** `hdri` (equirectangular, optional) adds the real night street behind the neon panels. */
export function createNeonEnvironment(
  renderer: THREE.WebGPURenderer,
  hdri: THREE.Texture | null = null,
): THREE.RenderTarget {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ATMOSPHERE.background);
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  for (const p of PANELS) {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    mat.color.setHex(p.color).multiplyScalar(p.strength);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.lookAt(0, 1, 0);
    scene.add(mesh);
    geos.push(geo);
    mats.push(mat);
  }
  if (hdri) {
    const geo = new THREE.SphereGeometry(40, 32, 16);
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    mat.colorNode = texture(hdri).rgb.mul(HDRI_GAIN);
    scene.add(new THREE.Mesh(geo, mat));
    geos.push(geo);
    mats.push(mat);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.035, 0.1, 50);
  pmrem.dispose();
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  return target;
}
