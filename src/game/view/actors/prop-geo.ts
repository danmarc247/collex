/**
 * Code-built props: a small builder that merges primitives into one geometry with a per-vertex
 * colour, glow (0 = painted surface, >0 = emissive strength) and surface flag, plus the shared
 * material that reads them. Weapons, gear, drones, canisters and drops are all built with it, so
 * each prop costs one draw call (or none, when baked into a character) and they share one program.
 *
 * Surface flags (SURF) pick roughness, metalness and light behaviour per vertex:
 * paint, tint (instance colour), eye (drone eye, instance brightness), flicker (visors, screens),
 * blink (status lights), metal (bare steel), rubber (grips, tape, cloth), coil (capacitor coils
 * that pulse with charge), lens (glass).
 *
 * Primitives keep their own smooth normals (cylinders, tori, spheres read rounded); boxes can be
 * chamfered (`cbox`) so edges catch the light; tubes follow curves (cables, wire wraps).
 */
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import {
  abs,
  attribute,
  clamp,
  float,
  fract,
  instancedDynamicBufferAttribute,
  mix,
  mx_noise_float,
  positionGeometry,
  sin,
  step,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { viewTime } from '../fx/shared';

/** Surface flags written per vertex. */
export const SURF = {
  paint: 0,
  tint: 1,
  eye: 2,
  flicker: 3,
  blink: 4,
  metal: 5,
  rubber: 6,
  coil: 7,
  lens: 8,
} as const;

type F = Node<'float'>;
type V3 = Node<'vec3'>;

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpC = new THREE.Color();

export interface Place {
  /** Position in metres. */
  p?: readonly [number, number, number];
  /** Euler rotation in radians. */
  r?: readonly [number, number, number];
  /** Scale. */
  s?: readonly [number, number, number];
}

/** Chamfered box: 44 triangles, flat faces with 45-degree bevels on every edge and corner. */
function chamferBox(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45);
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const pts: THREE.Vector3[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        pts.push(new THREE.Vector3(sx * (x - b), sy * y, sz * (z - b)));
        pts.push(new THREE.Vector3(sx * x, sy * (y - b), sz * (z - b)));
        pts.push(new THREE.Vector3(sx * (x - b), sy * (y - b), sz * z));
      }
  return new ConvexGeometry(pts) as unknown as THREE.BufferGeometry;
}

export class GeoBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];
  private flag: number[] = [];

  /** Adds a primitive (consumed: disposed after copying). Keeps its normals when it has them. */
  add(geo: THREE.BufferGeometry, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().compose(
      tmpP.set(...(at.p ?? [0, 0, 0])),
      tmpQ.setFromEuler(tmpE.set(...(at.r ?? [0, 0, 0]))),
      tmpS.set(...(at.s ?? [1, 1, 1])),
    );
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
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

  /** Box with chamfered edges (`bevel` metres). */
  cbox(
    w: number,
    h: number,
    d: number,
    bevel: number,
    hex: number,
    glow = 0,
    at: Place = {},
    flag = 0,
  ): this {
    const g = chamferBox(w, h, d, bevel);
    g.computeVertexNormals();
    return this.add(g, hex, glow, at, flag);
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

  /**
   * Partial cylinder wall (theta from `t0` over `tl`; theta 0 points to +z). Open by default
   * (a band: visors, collars); `open` false adds the caps (discs, wedges).
   */
  arc(
    r: number,
    h: number,
    seg: number,
    t0: number,
    tl: number,
    hex: number,
    glow = 0,
    at: Place = {},
    flag = 0,
    open = true,
  ): this {
    return this.add(new THREE.CylinderGeometry(r, r, h, seg, 1, open, t0, tl), hex, glow, at, flag);
  }

  torus(
    r: number,
    tube: number,
    seg: number,
    hex: number,
    glow = 0,
    at: Place = {},
    flag = 0,
    arc = Math.PI * 2,
    radial = 4,
  ): this {
    return this.add(new THREE.TorusGeometry(r, tube, radial, seg, arc), hex, glow, at, flag);
  }

  sphere(r: number, seg: number, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(3, seg >> 1)), hex, glow, at, flag);
  }

  /** Hemisphere dome (top half), e.g. lenses and lamp covers. */
  dome(r: number, seg: number, hex: number, glow = 0, at: Place = {}, flag = 0): this {
    return this.add(
      new THREE.SphereGeometry(r, seg, Math.max(2, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2),
      hex,
      glow,
      at,
      flag,
    );
  }

  /** A tube through points (cables, hoses). `closed` false. */
  tube(
    points: readonly (readonly [number, number, number])[],
    radius: number,
    seg: number,
    hex: number,
    glow = 0,
    flag = 0,
    radial = 4,
  ): this {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(new THREE.TubeGeometry(curve, seg, radius, radial, false), hex, glow, {}, flag);
  }

  /**
   * A wire wound around a vertical pole: `turns` turns from y0 to y1 at radius r (pole axis +y
   * through (cx, cz)).
   */
  helix(
    cx: number,
    cz: number,
    y0: number,
    y1: number,
    r: number,
    turns: number,
    wire: number,
    hex: number,
    glow = 0,
    flag = 0,
  ): this {
    const pts: [number, number, number][] = [];
    const n = Math.max(6, Math.round(turns * 8));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = t * turns * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, y0 + (y1 - y0) * t, cz + Math.sin(a) * r]);
    }
    return this.tube(pts, wire, n, hex, glow, flag, 3);
  }

  /** Flat shape extruded along z, from a 2D outline, with an optional bevel. */
  extrude(
    outline: readonly (readonly [number, number])[],
    depth: number,
    hex: number,
    glow = 0,
    at: Place = {},
    flag = 0,
    bevel = 0,
  ): this {
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 4,
    });
    g.translate(0, 0, -depth / 2);
    g.deleteAttribute('normal');
    return this.add(g, hex, glow, at, flag);
  }

  /** Appends another builder's output. */
  merge(other: GeoBuilder): this {
    this.pos.push(...other.pos);
    this.nor.push(...other.nor);
    this.col.push(...other.col);
    this.glow.push(...other.glow);
    this.flag.push(...other.flag);
    return this;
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

/** 1 where the flag attribute equals `id`. */
export function flagIs(flag: F, id: number): F {
  return float(1).sub(step(0.5, abs(flag.sub(id)))) as F;
}

export interface PropSurface {
  color: V3;
  emissive: V3;
  roughness: F;
  metalness: F;
}

/**
 * Surface of a prop vertex from colour, glow and flag: wear and grime from a noise field in
 * geometry space, roughness and metalness by flag, animated glow for flicker, blink and coil.
 * `phase` offsets the animation per object (0..1).
 */
export function propSurface(vc: V3, glow: F, flag: F, phase: F = float(0) as F): PropSurface {
  const p = positionGeometry as unknown as V3;
  const n = mx_noise_float(p.mul(9)).mul(0.5).add(0.5) as F;
  const fine = mx_noise_float(p.mul(41)).mul(0.5).add(0.5) as F;
  const metal = flagIs(flag, SURF.metal);
  const rubber = flagIs(flag, SURF.rubber);
  const lens = flagIs(flag, SURF.lens);
  const lit = step(0.001, glow) as F;
  // Grime darkens painted parts in blotches; scratches lighten bare metal.
  const grime = mix(float(1), n.mul(0.45).add(0.6), float(1).sub(lit)) as F;
  const scratch = step(0.78, fine).mul(metal).mul(0.35) as F;
  const albedo = vc.mul(grime).add(vec3(scratch, scratch, scratch)) as unknown as V3;
  const t = viewTime.add(phase.mul(7.3)) as F;
  const flicker = sin(t.mul(23))
    .mul(sin(t.mul(7.1)))
    .mul(0.18)
    .add(0.88) as F;
  const blink = step(fract(t.mul(0.7)), 0.12)
    .mul(0.9)
    .add(0.1) as F;
  const coil = sin(t.mul(7).sub(p.y.mul(38)))
    .mul(0.35)
    .add(0.75) as F;
  const anim = mix(
    mix(mix(float(1), flicker, flagIs(flag, SURF.flicker)), blink, flagIs(flag, SURF.blink)),
    coil,
    flagIs(flag, SURF.coil),
  ) as F;
  const roughness = clamp(
    mix(
      mix(mix(float(0.5).add(n.mul(0.25)), float(0.22).add(fine.mul(0.2)), metal), float(0.88), rubber),
      float(0.05),
      lens,
    ),
    0.04,
    1,
  ) as F;
  const metalness = mix(mix(float(0.15), float(0.9), metal), float(0.6), lens).mul(float(1).sub(rubber)) as F;
  return {
    color: albedo.mul(float(1).sub(glow.min(1).mul(0.6))) as unknown as V3,
    emissive: vc.mul(glow.mul(anim)) as unknown as V3,
    roughness,
    metalness,
  };
}

/** The shared prop material: vertex colour as albedo, vertex colour * glow as emission. */
export function createPropMaterial(tint?: THREE.InstancedBufferAttribute): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = tint ? 'prop_tinted' : 'prop_painted';
  const vc = attribute('color', 'vec3') as unknown as V3;
  // With a per-instance tint, vertices flagged `tint` take the instance colour (loot tape in tier colour).
  const flag = attribute('flag', 'float') as unknown as F;
  const c = tint
    ? (mix(
        vc,
        vc.mul(instancedDynamicBufferAttribute(tint, 'vec3') as unknown as V3),
        flagIs(flag, SURF.tint),
      ) as unknown as V3)
    : vc;
  const glow = attribute('glow', 'float') as unknown as F;
  const s = propSurface(c, glow, flag);
  m.colorNode = s.color;
  m.emissiveNode = s.emissive;
  m.roughnessNode = s.roughness;
  m.metalnessNode = s.metalness;
  return m;
}
