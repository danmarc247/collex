/**
 * Small shared pieces of the effects layer: the deterministic view clock uniform (the TSL `time`
 * node follows the wall clock, which test mode forbids), a seeded cosmetic PRNG, and the camera
 * basis used to face billboards.
 */
import { type ExtractStore, getStore, type Trait, type World } from 'koota';
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** Deterministic seconds (FrameInfo.time), written once per frame by the actors view. */
export const viewTime = uniform(0);

/** Mulberry32: cosmetic randomness only (never feeds the simulation). */
export class CosmeticRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
}

/** Koota entity id (index into SoA stores) of a packed entity number. */
export function eid(entity: number): number {
  return entity & 0xfffff;
}

/** Integer hash to 0..1, for stable per-entity choices. */
export function hash01(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Camera right/up/forward in world space, refreshed once per frame. */
export class CameraBasis {
  readonly right = new THREE.Vector3(1, 0, 0);
  readonly up = new THREE.Vector3(0, 1, 0);
  /** From the scene toward the camera. */
  readonly back = new THREE.Vector3(0, 0, 1);
  readonly position = new THREE.Vector3();
  update(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this.right.set(e[0] as number, e[1] as number, e[2] as number).normalize();
    this.up.set(e[4] as number, e[5] as number, e[6] as number).normalize();
    this.back.set(e[8] as number, e[9] as number, e[10] as number).normalize();
    this.position.set(e[12] as number, e[13] as number, e[14] as number);
  }
}

/** Shortest-arc interpolation of two angles. */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const registered = new WeakMap<World, Set<Trait>>();

/**
 * SoA store of a trait, registering the trait in the world first if no entity ever had it
 * (koota's getStore throws for unregistered traits). Read-only use.
 */
export function storeOf<T extends Trait>(world: World, trait: T): ExtractStore<T> {
  let set = registered.get(world);
  if (!set) {
    set = new Set();
    registered.set(world, set);
  }
  if (!set.has(trait)) {
    world.query(trait);
    set.add(trait);
  }
  return getStore(world, trait);
}
