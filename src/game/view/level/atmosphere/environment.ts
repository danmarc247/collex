/**
 * Neon environment: a tiny generated scene of coloured emissive panels in the dark, prefiltered
 * once with PMREM and used as scene.environment, so wet and glossy surfaces pick up cyan,
 * magenta, sodium and ultraviolet reflections without any HDRI download.
 */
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

export function createNeonEnvironment(renderer: THREE.WebGPURenderer): THREE.RenderTarget {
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
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Three r188's optional blur samples the temporary cube before its mips are filled on WebGL.
  // Skip just that pre-blur on the fallback. PMREM still generates the full roughness chain.
  const target = pmrem.fromScene(scene, 'isWebGLBackend' in renderer.backend ? 0 : 0.035, 0.1, 50);
  pmrem.dispose();
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  return target;
}

const made = new WeakMap<THREE.WebGPURenderer, THREE.RenderTarget>();

/** The same picture lights every place, so each renderer makes it once and keeps it. */
export function neonEnvironment(renderer: THREE.WebGPURenderer): THREE.RenderTarget {
  let target = made.get(renderer);
  if (!target) {
    target = createNeonEnvironment(renderer);
    made.set(renderer, target);
  }
  return target;
}
