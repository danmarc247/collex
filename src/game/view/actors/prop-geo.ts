/**
 * Code-built low-poly props: a tiny builder that merges primitives into one geometry with a
 * per-vertex colour and glow (0 = painted surface, >0 = emissive strength), plus the one shared
 * material that reads them. Weapons, enemy props, drones and drops are all built with it, so each
 * prop costs one draw call and they share one program.
 *
 * Extra float attribute `flag` marks vertices for shader tricks (drone rotor spin, drone eye).
 */
import { attribute, float, instancedDynamicBufferAttribute, mix, step } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpC = new THREE.Color();

export interface Place {
  /** Position in metres. */
  p?: [number, number, number];
  /** Euler rotation in radians. */
  r?: [number, number, number];
  /** Scale. */
  s?: [number, number, number];
}

export class GeoBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];
  private flag: number[] = [];

  /** Adds a primitive (consumed: disposed after copying). */
  add(geo: THREE.BufferGeometry, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().compose(
      tmpP.set(...(at.p ?? [0, 0, 0])),
      tmpQ.setFromEuler(tmpE.set(...(at.r ?? [0, 0, 0]))),
      tmpS.set(...(at.s ?? [1, 1, 1])),
    );
    g.applyMatrix4(m);
    g.computeVertexNormals();
    const P = g.attributes.position as THREE.BufferAttribute;
    const Nn = g.attributes.normal as THREE.BufferAttribute;
    tmpC.setHex(hex);
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(Nn.getX(i), Nn.getY(i), Nn.getZ(i));
      this.col.push(tmpC.r, tmpC.g, tmpC.b);
      this.glow.push(glow);
      this.flag.push(flag);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }

  box(w: number, h: number, d: number, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, glow, at, flag);
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    seg: number,
    hex: number,
    glow = 0,
    at: Place = {},
    flag = 0,
  ): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), hex, glow, at, flag);
  }

  torus(r: number, tube: number, seg: number, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    return this.add(new THREE.TorusGeometry(r, tube, 4, seg), hex, glow, at, flag);
  }

  sphere(r: number, seg: number, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(3, seg >> 1)), hex, glow, at, flag);
  }

  /** Flat shape extruded along z, from a 2D outline. */
  extrude(outline: [number, number][], depth: number, hex: number, glow = 0, at: Place = {}): this {
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    return this.add(g, hex, glow, at);
  }

  get triangles(): number {
    return this.pos.length / 9;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('flag', new THREE.Float32BufferAttribute(this.flag, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** The shared prop material: vertex colour as albedo, vertex colour * glow as emission. */
export function createPropMaterial(tint?: THREE.InstancedBufferAttribute): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = tint ? 'prop_tinted' : 'prop_painted';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  // With a per-instance tint, vertices flagged 1 take the instance colour (loot tape in tier colour).
  const flag = attribute('flag', 'float') as unknown as Node<'float'>;
  const c = tint
    ? (mix(
        vc,
        vc.mul(instancedDynamicBufferAttribute(tint, 'vec3') as unknown as Node<'vec3'>),
        step(0.5, flag),
      ) as unknown as Node<'vec3'>)
    : vc;
  const glow = attribute('glow', 'float') as unknown as Node<'float'>;
  m.colorNode = c.mul(float(1).sub(glow.min(1).mul(0.6)));
  m.emissiveNode = c.mul(glow);
  m.roughnessNode = float(0.42);
  m.metalnessNode = float(0.35);
  return m;
}
