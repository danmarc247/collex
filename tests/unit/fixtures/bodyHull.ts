/** How far K-04's body reaches around each joint, measured on the model of play, and how deep a point lies in it. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { heroGeometry } from '../../../src/game/view/actors/heroFile';
import { DRAWN_BONES, drawnJoints } from '../../../src/game/view/actors/heroStance';

const SLICE = 0.04;
const SECTORS = 16;

/** One slice of a limb: its middle, and how far the skin is from there in each direction. */
interface Slice {
  readonly middle: THREE.Vector2;
  readonly reach: Float64Array;
}
export interface Hull {
  readonly along: 'x' | 'y';
  readonly slices: Map<number, Slice>;
}

const across = (along: 'x' | 'y', p: THREE.Vector3, out: THREE.Vector2) =>
  along === 'x' ? out.set(p.y, p.z) : out.set(p.x, p.z);
const sliceOf = (along: 'x' | 'y', p: THREE.Vector3) => Math.floor(p[along] / SLICE);
const sector = (v: THREE.Vector2) => Math.floor((v.angle() / (Math.PI * 2)) * SECTORS) % SECTORS;

function slice(corners: readonly THREE.Vector2[]): Slice {
  const middle = new THREE.Box2().setFromPoints([...corners]).getCenter(new THREE.Vector2());
  const found = new Float64Array(SECTORS);
  for (const c of corners) {
    const d = c.clone().sub(middle);
    found[sector(d)] = Math.max(found[sector(d)] as number, d.length());
  }
  // The model has few corners: a direction without one takes the nearer neighbour.
  const reach = found.map((r, i) => {
    for (let n = 0; n < SECTORS; n++) {
      const near = Math.max(found[(i + n) % SECTORS] as number, found[(i - n + SECTORS) % SECTORS] as number);
      if (near) return near;
    }
    return r;
  });
  return { middle, reach };
}

export async function bodyHulls(): Promise<ReadonlyMap<string, Hull>> {
  const file = new Uint8Array(await readFile('public/assets/characters/hero/k04.glb')).buffer;
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file, '');
  let mesh: THREE.Mesh | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) mesh = o;
  });
  if (!mesh) throw Error('no body');
  const body = heroGeometry(mesh.geometry);
  const [at, joint, share] = ['position', 'skinIndex', 'skinWeight'].map((n) => body.getAttribute(n)) as [
    THREE.BufferAttribute,
    THREE.BufferAttribute,
    THREE.BufferAttribute,
  ];
  const found = new Map<string, Map<number, THREE.Vector2[]>>();
  const helmet = drawnJoints.bind[drawnJoints.i('head')] as THREE.Vector3;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    let main = 0;
    for (let k = 1; k < 4; k++) if (share.getComponent(i, k) > share.getComponent(i, main)) main = k;
    const name = DRAWN_BONES[joint.getComponent(i, main)] as string;
    // The coat is cloth and swings on its own; toes and hands carry no plates near them.
    if (/^(coat|root|toes|hand)/.test(name)) continue;
    p.fromBufferAttribute(at, i);
    // The whip of the antenna behind the helmet is a wire, no body.
    if (name === 'head' && Math.hypot(p.x - helmet.x, p.z - helmet.z) > 0.165) continue;
    const rows = found.get(name) ?? new Map<number, THREE.Vector2[]>();
    found.set(name, rows);
    const n = sliceOf(axisOf(name), p);
    const row = rows.get(n) ?? [];
    rows.set(n, row);
    row.push(across(axisOf(name), p, new THREE.Vector2()));
  }
  return new Map(
    [...found].map(([name, rows]) => [
      name,
      { along: axisOf(name), slices: new Map([...rows].map(([n, corners]) => [n, slice(corners)])) },
    ]),
  );
}

const axisOf = (name: string) => (/arm|wrist/.test(name) ? 'x' : 'y');
const here = new THREE.Vector2();

/** Metres below the skin, or a negative number. `p` stands in the drawing pose of the joint. */
export function depthIn(hull: Hull, p: THREE.Vector3): number {
  const row = hull.slices.get(sliceOf(hull.along, p));
  if (!row) return -1;
  across(hull.along, p, here).sub(row.middle);
  return (row.reach[sector(here)] as number) - here.length();
}
