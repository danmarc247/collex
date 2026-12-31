/** Service cabinets, mounted on the existing clamp above a failed coolant return. */
import { attribute, positionWorld, sin, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { TilesetId } from '../../../../shared/tilesets';
import { facesCamera } from '../weather/faultPlaces';
import { castMetal } from './castings';

type Anchor = { x: number; z: number; yaw: number };
export function presses(id: TilesetId | undefined, sites: readonly Anchor[]) {
  const pump = id === 'corroded_noir';
  const booth = id === 'projection_sanctuary';
  if (!pump && !booth && id !== 'subdeck_media' && id !== 'cyanotype_vault') return;
  const mounts = sites.filter((s) => facesCamera(s.yaw)).slice(0, pump || booth ? 3 : 4);
  if (!mounts.length) return;
  const tape = id === 'subdeck_media';
  const dark = 0x171d24,
    edge = 0xb9b8a7,
    copper = 0xb97946,
    steel = 0x54606b,
    paint = pump ? 0x662429 : booth ? 0x266261 : tape ? 0x853724 : 0x264f68;
  const points: number[] = [],
    colors: number[] = [],
    lamps: number[] = [];
  function part(g: THREE.BufferGeometry, tint: number, x: number, y: number, z: number, lit = 0) {
    const pos = g.getAttribute('position'),
      c = new THREE.Color(tint);
    for (let i = 0; i < (g.index?.count ?? pos.count); i++) {
      const j = g.index?.getX(i) ?? i;
      points.push(pos.getX(j) + x, pos.getY(j) + y, pos.getZ(j) + z);
      colors.push(c.r, c.g, c.b);
      lamps.push(lit);
    }
    g.dispose();
  }
  function plate(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    lit = 0,
  ) {
    part(new THREE.BoxGeometry(w, h, d).rotateZ(tilt), tint, x, y, z, lit);
  }
  function pin(tint: number, x: number, y: number, z: number, r: number, d: number) {
    part(new THREE.CylinderGeometry(r, r, d, 12).rotateX(Math.PI / 2), tint, x, y, z);
  }
  plate(dark, 0, 1.94, -0.035, 0.83, 1.04, 0.14);
  plate(paint, -0.015, 1.98, 0.039, 0.77, 0.91, 0.025);
  plate(dark, -0.025, 1.98, 0.056, 0.69, 0.79, 0.016);
  for (const sign of [-1, 1]) {
    plate(steel, sign * 0.398, 1.92, 0.048, 0.045, 1, 0.064);
    for (const y of [1.49, 2.38]) pin(edge, sign * 0.398, y, 0.087, 0.019, 0.017);
  }
  plate(steel, 0, 2.46, 0.041, 0.88, 0.056, 0.21);
  for (let i = 0; i < 8; i++)
    plate(i < 3 ? copper : edge, -0.29 + i * 0.038, 1.486, 0.059, 0.02, 0.045, 0.02, 0, i < 3 ? 1 : 0);
  if (pump) {
    // Bleed manifold. The enamel dial has a short red danger sector and a bent pointer.
    pin(copper, 0, 2.117, 0.089, 0.235, 0.047);
    pin(dark, 0, 2.117, 0.118, 0.217, 0.024);
    pin(edge, 0, 2.117, 0.135, 0.182, 0.014);
    for (let i = 0; i < 17; i++) {
      const a = ((i - 8) * Math.PI) / 12;
      plate(
        i > 13 ? 0x9d1619 : dark,
        0.147 * Math.sin(a),
        2.117 + 0.147 * Math.cos(a),
        0.145,
        0.012,
        i % 4 === 0 ? 0.049 : 0.025,
        0.005,
        -a,
      );
    }
    plate(0x9d1619, 0.053, 2.154, 0.154, 0.172, 0.019, 0.009, 0.61);
    pin(dark, 0, 2.117, 0.161, 0.032, 0.024);
    for (const side of [-1, 1]) {
      const x = side * 0.209;
      part(new THREE.CylinderGeometry(0.053, 0.053, 0.273, 10), steel, x, 1.746, 0.119);
      for (const y of [1.64, 1.84])
        part(new THREE.CylinderGeometry(0.067, 0.067, 0.036, 10), copper, x, y, 0.119);
      plate(edge, x, 1.741, 0.177, 0.019, side === 1 ? 0.066 : 0.136, 0.01, 0, 1);
    }
    pin(copper, 0, 1.729, 0.118, 0.069, 0.086);
    plate(paint, 0, 1.729, 0.177, 0.19, 0.04, 0.027, -0.43);
  } else if (booth) {
    // Portrait monitor, deep louvres and jack patch with one short loop.
    plate(steel, 0, 2.13, 0.089, 0.61, 0.41, 0.054);
    plate(dark, 0, 2.13, 0.122, 0.56, 0.365, 0.022);
    for (let i = 0; i < 21; i++) {
      const amp = 0.03 + 0.245 * Math.exp(-(((i - 7) / 3) ** 2)) + 0.149 * Math.exp(-(((i - 15) / 2) ** 2));
      plate(edge, (i - 10) * 0.024, 2.13, 0.14, 0.012, amp, 0.007, 0, i === 12 ? 0.1 : 0.67);
    }
    for (let i = 0; i < 6; i++) plate(steel, 0.116, 1.64 + 0.046 * i, 0.118, 0.334, 0.021, 0.086, 0.04);
    for (const x of [-0.26, -0.136])
      for (const y of [1.735, 1.85]) {
        pin(copper, x, y, 0.109, 0.043, 0.088);
        pin(dark, x, y, 0.157, 0.025, 0.014);
      }
    part(new THREE.TorusGeometry(0.062, 0.014, 5, 12, Math.PI).rotateZ(Math.PI), paint, -0.198, 1.735, 0.167);
  } else if (tape) {
    // Two worn five-spoke spools. The tape runs around the lower guide and returns up the right edge.
    for (const sign of [-1, 1]) {
      const x = sign * 0.147,
        y = 2.15 + sign * 0.044;
      pin(steel, x, y, 0.083, 0.147, 0.036);
      pin(0x382924, x, y, 0.107, sign === 1 ? 0.087 : 0.131, 0.023);
      part(
        castMetal('reel')
          .rotateX(Math.PI / 2)
          .scale(0.435, 0.435, 0.435)
          .rotateZ(sign * 0.75),
        sign === 1 ? edge : copper,
        x,
        y,
        0.122,
      );
      pin(dark, x, y, 0.194, 0.024, 0.021);
      pin(edge, sign * 0.256, 1.74, 0.102, 0.035, 0.07);
      plate(copper, sign * 0.259, 1.835, 0.12, 0.012, 0.2, 0.01);
      plate(copper, sign * 0.158, 1.712, 0.121, 0.21, 0.014, 0.012, sign * 0.14);
    }
    plate(steel, 0, 1.72, 0.105, 0.17, 0.126, 0.092);
    plate(dark, 0, 1.73, 0.155, 0.13, 0.057, 0.015);
    for (let i = 0; i < 5; i++) plate(edge, -0.048 + i * 0.024, 1.732, 0.167, 0.011, 0.033, 0.01, 0, 1);
  } else {
    // Cyan contact print. The lower edge hangs free under the roller.
    plate(0x2d7891, -0.034, 1.94, 0.075, 0.49, 0.695, 0.012, -0.058);
    for (const side of [-1, 1]) {
      plate(edge, side * 0.265, 1.979, 0.104, 0.019, 0.76, 0.038);
      plate(copper, side * 0.265, 2.195, 0.132, 0.068, 0.14, 0.08);
      plate(edge, side * 0.173, 1.91, 0.094, 0.009, 0.52, 0.007);
      for (const y of [1.65, 2.17]) plate(edge, 0, y, 0.094, 0.35, 0.009, 0.007);
    }
    for (let i = 0; i < 9; i++)
      plate(0xbdecef, -0.1 + i * 0.019, 1.894, 0.096, 0.008, 0.23 - Math.abs(i - 4) * 0.03, 0.007, 0.28);
    for (let i = 0; i < 7; i++) plate(edge, -0.12 + i * 0.036, 1.704, 0.098, 0.018, 0.024, 0.009);
    part(new THREE.CylinderGeometry(0.047, 0.047, 0.55, 12).rotateZ(Math.PI / 2), steel, 0, 2.204, 0.144);
    plate(0x8be4fe, 0, 2.144, 0.156, 0.464, 0.018, 0.028, 0, 1);
    plate(steel, 0.344, 1.889, 0.122, 0.037, 0.36, 0.056, -0.18);
    pin(copper, 0.374, 1.71, 0.14, 0.039, 0.047);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('pilot', new THREE.Float32BufferAttribute(lamps, 1));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    metalness: 0.37,
    roughness: 0.48,
  });
  const clock = uniform(0);
  const phase = positionWorld.x.mul(4).add(positionWorld.z.mul(2)).add(clock.mul(1.7));
  material.emissiveNode = (
    pump
      ? vec3(0.6, 0.063, 0.029)
      : booth
        ? vec3(0.055, 0.54, 0.42)
        : tape
          ? vec3(0.69, 0.24, 0.055)
          : vec3(0.12, 0.52, 0.73)
  )
    .mul(attribute('pilot', 'float'))
    .mul(sin(phase).mul(0.22).add(0.78))
    .add(attribute('color', 'vec3').mul(tape || pump || booth ? 0.17 : 0.07));
  const mesh = new THREE.InstancedMesh(geometry, material, mounts.length);
  mesh.name = pump ? 'bleed-manifold' : booth ? 'booth-monitor' : tape ? 'tape-transport' : 'contact-printer';
  const matrix = new THREE.Matrix4();
  mounts.forEach(({ x, z, yaw }, i) => {
    mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x, 0, z));
  });
  return {
    mesh,
    move(time: number) {
      clock.value = time;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
