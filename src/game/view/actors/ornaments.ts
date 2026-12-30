/**
 * Marks of rank, made of the enemy's own broken machinery (scripts/blender/weapons/marks.py). An elite has one tall
 * plate off its back, sheared into pieces; a leader a collapsed antenna fan to one side. They hang behind the body
 * without touching it, slip a little and never turn, so that the outline stays the same.
 */
import * as THREE from 'three/webgpu';
import type { Actor } from './actorState';
import { castArsenal } from './arsenal/arsenal';
import { createMarkMaterial } from './arsenal/material';
import type { FigureBatches, FigurePart } from './figureBatches';
import { isLean } from './kits/table';

export const LEADER_MARK = 'mark-leader';
export const ELITE_MARK = 'mark-elite';

/** Metres and radians on a figure. `low`: on a body that runs on all fours. `flying`: the height of the mark's foot below a drone. */
const SEAT = {
  low: { y: -0.62, z: -0.3, scale: 0.82 },
  flying: { y: -1.42, z: 0.12, scale: 0.86 },
} as const;
/** It hangs loose: a slow sway, and now and then a jump aside like a slipped picture. */
const LOOSE = { sway: 0.05, pace: 1.3, every: 3.7, length: 0.09, jump: 0.2 } as const;

/** Turn of a mark around the figure at a time, in radians. */
export function markSlip(time: number, seed: number, still: boolean): number {
  if (still) return 0;
  const beat = (time + seed * 17) % LOOSE.every;
  const jump = beat < LOOSE.length ? LOOSE.jump * (seed < 0.5 ? 1 : -1) : 0;
  return LOOSE.sway * Math.sin(time * LOOSE.pace + seed * 6.28) + jump;
}

export interface OrnamentLibrary {
  /** Empty nodes that place a mark on a figure; it is drawn instanced under the node's name. */
  leader(): THREE.Object3D;
  elite(): THREE.Object3D;
  /** Seats the mark for the body `a` wears now and lets it hang loose. */
  sway(a: Actor, time: number, still: boolean): void;
  dispose(): void;
}

export function createOrnamentLibrary(batches: FigureBatches, capacity: number): OrnamentLibrary {
  const material = createMarkMaterial();
  const leader = castArsenal(LEADER_MARK);
  const elite = castArsenal(ELITE_MARK);
  batches.add({ key: LEADER_MARK, geometry: leader, material, capacity: 8, castShadow: true });
  batches.add({ key: ELITE_MARK, geometry: elite, material, capacity, castShadow: true });
  const node = (name: string) => {
    const o = new THREE.Object3D();
    o.name = name;
    return o;
  };
  return {
    leader: () => node(LEADER_MARK),
    elite: () => node(ELITE_MARK),
    sway(a, time, still) {
      const mark = a.ornament;
      if (!mark) return;
      const low = mark.name === ELITE_MARK && !isLean(a.kit?.kit ?? null);
      mark.position.set(0, low ? SEAT.low.y : 0, low ? SEAT.low.z : 0);
      mark.scale.setScalar(low ? SEAT.low.scale : 1);
      mark.rotation.y = markSlip(time, a.seed, still);
    },
    dispose() {
      leader.dispose();
      elite.dispose();
      material.dispose();
    },
  };
}

/** Draws the mark of an elite that flies. */
export class FlyingMarks {
  private readonly node = new THREE.Object3D();
  private readonly part: FigurePart = { key: ELITE_MARK, node: this.node, local: null, color: null };
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly slip = new THREE.Quaternion();

  constructor(private readonly batches: FigureBatches) {}

  /** `turn`: how the drone hangs, `y`: the height of its middle. */
  push(x: number, y: number, z: number, turn: THREE.Quaternion, size: number, slip: number, casts: boolean) {
    const scale = SEAT.flying.scale * size;
    this.turn.copy(turn).multiply(this.slip.setFromAxisAngle(UP, slip));
    this.at.set(0, SEAT.flying.y * scale, SEAT.flying.z).applyQuaternion(this.turn);
    this.at.x += x;
    this.at.y += y;
    this.at.z += z;
    this.node.matrixWorld.compose(this.at, this.turn, this.size.setScalar(scale));
    this.batches.push(this.part, casts);
  }
}
const UP = new THREE.Vector3(0, 1, 0);
