/** A flush rotary distributor. Brass shoes bridge the expansion joints in the seven feeds. */
import * as THREE from 'three/webgpu';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { FOUNDRY_CONDUIT_TARGETS } from '../outpost2.data';

const { attribute, sin } = THREE.TSL;

export const spine = cellToWorld(24.5, 15.5);
export function buildDistributor({ trackGeo, trackMat, uGlowTime }: BuildKit) {
  const points: number[] = [],
    colors: number[] = [],
    feeds: number[] = [];
  const iron = 0x251f1b,
    brass = 0xb57c42,
    steel = 0x675b4b,
    black = 0x110f0d;
  const tau = Math.PI * 2;
  function sector(start: number, end: number, r: number, R: number, y: number, paint: number, lit = 0) {
    const c = new THREE.Color(paint);
    for (const [a, d] of [
      [start, r],
      [end, R],
      [start, R],
      [start, r],
      [end, r],
      [end, R],
    ] as const) {
      points.push(d * Math.cos(a), y, d * Math.sin(a));
      colors.push(c.r, c.g, c.b);
      feeds.push(lit);
    }
  }
  for (let i = 0; i < 96; i++) {
    const a = (i * tau) / 96,
      b = ((i + 1) * tau) / 96;
    sector(a, b, 0, 1.87, 0.012, black);
    sector(a, b, 0.12, 0.43, 0.015, steel);
    sector(a, b, 0.45, 0.495, 0.017, brass);
    // Twelve cast vanes with a narrow gap and a cut-back leading edge.
    const tooth = i % 8;
    if (tooth !== 7) sector(a, b, 0.52 + tooth * 0.044, 1.21, 0.017, tooth === 0 ? brass : iron);
    sector(a, b, 1.235, 1.28, 0.018, brass);
    sector(a, b, 1.315, 1.78, 0.019, i % 12 === 0 ? iron : steel);
    sector(a, b, 1.81, 1.85, 0.02, brass);
    sector(a, a + 0.019, 1.36, i % 4 === 0 ? 1.68 : 1.47, 0.021, i % 4 === 0 ? brass : black);
  }
  for (const target of FOUNDRY_CONDUIT_TARGETS) {
    const end = cellToWorld(target.cellX, target.cellZ);
    const a = Math.atan2(end.z - spine.z, end.x - spine.x);
    sector(a - 0.105, a + 0.105, 1.5, 2.13, 0.024, black);
    sector(a - 0.09, a + 0.09, 1.55, 2.1, 0.026, brass);
    sector(a - 0.071, a + 0.071, 1.6, 2.11, 0.028, iron);
    sector(a - 0.044, a + 0.044, 1.68, 2.08, 0.031, target.color, 1);
  }
  const geometry = trackGeo(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('feed', new THREE.Float32BufferAttribute(feeds, 1));
  geometry.computeVertexNormals();
  const material = trackMat(
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.48 }),
  );
  material.emissiveNode = attribute('color', 'vec3').mul(
    attribute('feed', 'float')
      .mul(sin(uGlowTime.mul(2.8)).mul(0.07).add(0.52))
      .add(0.055),
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'foundry-distributor';
  mesh.position.set(spine.x, 0, spine.z);
  mesh.receiveShadow = true;
  return mesh;
}
