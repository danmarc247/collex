import { createWorld, type World } from 'koota';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { Drones } from '../../../src/game/view/actors/drones';
import type { Level } from '../../../src/sim/level/schema';
import { ENEMY } from '../../../src/sim/tuning';
import type { Sim } from '../../../src/sim/world/sim';
import { Corpse, Enemy, Facing, Position, PrevPosition, Velocity } from '../../../src/sim/world/traits';

function makeSim(world: World): Sim {
  return {
    world,
    level: {
      v: 1,
      theme: 'tenement',
      seed: 7,
      depth: 0,
      w: 16,
      h: 16,
      tiles: [],
      surface: [],
      rooms: [],
      links: [],
      props: [],
      lights: [],
      spawns: [],
      stations: [],
      start: { x: 0, z: 0 },
      exit: { x: 0, z: 0 },
    } as unknown as Level,
    nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

function spawnDrone(
  world: World,
  x: number,
  z: number,
  state: 'idle' | 'windup' | 'strike' = 'idle',
  elite = false,
) {
  return world.spawn(
    Enemy({ kind: 'drone', state, stateSteps: state === 'windup' ? 12 : 0, elite }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle: 0.4, prev: 0.2 }),
    Velocity({ x: 1.5, z: -0.8 }),
  );
}

describe('Drones', () => {
  test('builds a single translucent Fresnel medusa InstancedMesh with all anatomy flags and #FF2442 CV frame', () => {
    const drones = new Drones(16);
    try {
      expect(drones.mesh).toBeInstanceOf(THREE.InstancedMesh);
      expect(drones.mesh.count).toBe(0);
      expect(drones.mesh.visible).toBe(false);

      const mat = drones.mesh.material as THREE.MeshStandardNodeMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(mat.transparent).toBe(true);
      expect(mat.depthWrite).toBe(false);
      expect(mat.positionNode).not.toBeNull();
      expect(mat.opacityNode).not.toBeNull();
      expect(mat.emissiveNode).not.toBeNull();
      expect(mat.colorNode).not.toBeNull();
      expect(mat.roughnessNode).not.toBeNull();
      expect(mat.metalnessNode).not.toBeNull();

      const geo = drones.mesh.geometry;
      const flag = geo.getAttribute('flag') as THREE.BufferAttribute;
      const color = geo.getAttribute('color') as THREE.BufferAttribute;
      expect(flag).toBeDefined();
      expect(color).toBeDefined();

      const flags = new Set<number>();
      let hasCrimsonFrame = false;
      const expectedCrimson = new THREE.Color(0xff2442);
      for (let i = 0; i < flag.count; i++) {
        const f = flag.getX(i);
        flags.add(f);
        if (f === 3) {
          const dr = Math.abs(color.getX(i) - expectedCrimson.r);
          const dg = Math.abs(color.getY(i) - expectedCrimson.g);
          const db = Math.abs(color.getZ(i) - expectedCrimson.b);
          if (dr < 1e-4 && dg < 1e-4 && db < 1e-4) hasCrimsonFrame = true;
        }
      }
      expect(flags).toEqual(new Set([0, 1, 2, 3]));
      expect(hasCrimsonFrame).toBe(true);
    } finally {
      drones.dispose();
    }
  });

  test('updates live drones, windup state, distance culling, and corpses cleanly', () => {
    const world = createWorld();
    const sim = makeSim(world);
    const drones = new Drones(8);
    try {
      spawnDrone(world, 1, 2, 'idle', false);
      spawnDrone(world, -2, 1, 'windup', true);
      // Out of hideDist range: culled.
      spawnDrone(world, 50, 50, 'idle', false);
      // Non-drone enemy: ignored.
      world.spawn(
        Enemy({ kind: 'standin', state: 'idle' }),
        Position({ x: 0, z: 0 }),
        PrevPosition({ x: 0, z: 0 }),
        Facing({ angle: 0, prev: 0 }),
        Velocity({ x: 0, z: 0 }),
      );
      // Fresh drone corpse: rendered while falling.
      world.spawn(
        Corpse({ kind: 'drone', steps: ENEMY.corpseSteps - 6 }),
        Position({ x: 2, z: -1 }),
        Facing({ angle: 0.5, prev: 0.5 }),
      );

      const drawn = drones.update(sim, 0.5, 1.25, 0, 0, 20);
      expect(drawn).toBe(3);
      expect(drones.count).toBe(3);
      expect(drones.mesh.count).toBe(3);
      expect(drones.mesh.visible).toBe(true);

      // Expired corpse disappears and empty update hides mesh.
      const nextWorld = createWorld();
      const emptySim = makeSim(nextWorld);
      expect(drones.update(emptySim, 1, 2.0, 0, 0, 20)).toBe(0);
      expect(drones.mesh.visible).toBe(false);
    } finally {
      drones.dispose();
    }
  });

  test('update() reuses pre-allocated buffers and allocates zero Three.js objects per frame', () => {
    const world = createWorld();
    const sim = makeSim(world);
    spawnDrone(world, 1, 1, 'idle', false);
    spawnDrone(world, -1, 2, 'strike', true);
    world.spawn(
      Corpse({ kind: 'drone', steps: ENEMY.corpseSteps - 4 }),
      Position({ x: 0, z: -2 }),
      Facing({ angle: 0, prev: 0 }),
    );
    const drones = new Drones(8);
    try {
      // Warm up storeOf WeakMap registration and initial buffer versions.
      drones.update(sim, 0.5, 0.1, 0, 0, 25);

      const matrixArrayRef = drones.mesh.instanceMatrix.array;
      const matrixAttrRef = drones.mesh.instanceMatrix;
      const geoRef = drones.mesh.geometry;
      const matRef = drones.mesh.material;

      const seenMatrices = new Set<THREE.Matrix4>();
      const seenQuats = new Set<THREE.Quaternion>();
      const seenEulers = new Set<THREE.Euler>();
      const seenVecs = new Set<THREE.Vector3>();

      const origCompose = THREE.Matrix4.prototype.compose;
      const origSetFromEuler = THREE.Quaternion.prototype.setFromEuler;
      const origEulerSet = THREE.Euler.prototype.set;
      const origVecSet = THREE.Vector3.prototype.set;
      const origVecSetScalar = THREE.Vector3.prototype.setScalar;

      vi.spyOn(THREE.Matrix4.prototype, 'compose').mockImplementation(function (
        this: THREE.Matrix4,
        pos: THREE.Vector3,
        q: THREE.Quaternion,
        s: THREE.Vector3,
      ) {
        seenMatrices.add(this);
        return origCompose.call(this, pos, q, s);
      });
      vi.spyOn(THREE.Quaternion.prototype, 'setFromEuler').mockImplementation(function (
        this: THREE.Quaternion,
        euler: THREE.Euler,
        update?: boolean,
      ) {
        seenQuats.add(this);
        return origSetFromEuler.call(this, euler, update);
      });
      vi.spyOn(THREE.Euler.prototype, 'set').mockImplementation(function (
        this: THREE.Euler,
        x: number,
        y: number,
        z: number,
        order?: THREE.EulerOrder,
      ) {
        seenEulers.add(this);
        return origEulerSet.call(this, x, y, z, order);
      });
      vi.spyOn(THREE.Vector3.prototype, 'set').mockImplementation(function (
        this: THREE.Vector3,
        x: number,
        y: number,
        z?: number,
      ) {
        seenVecs.add(this);
        return origVecSet.call(this, x, y, z ?? 0);
      });
      vi.spyOn(THREE.Vector3.prototype, 'setScalar').mockImplementation(function (
        this: THREE.Vector3,
        scalar: number,
      ) {
        seenVecs.add(this);
        return origVecSetScalar.call(this, scalar);
      });
      const float32Spy = vi.spyOn(globalThis, 'Float32Array');

      for (let i = 1; i <= 10; i++) {
        const count = drones.update(sim, 0.5, i * (1 / 60), 0, 0, 25);
        expect(count).toBe(3);
      }

      expect(drones.mesh.geometry).toBe(geoRef);
      expect(drones.mesh.material).toBe(matRef);
      expect(drones.mesh.instanceMatrix).toBe(matrixAttrRef);
      expect(drones.mesh.instanceMatrix.array).toBe(matrixArrayRef);
      expect(seenMatrices.size).toBe(1);
      expect(seenQuats.size).toBe(1);
      expect(seenEulers.size).toBe(1);
      expect(seenVecs.size).toBe(2);
      expect(float32Spy).not.toHaveBeenCalled();

      vi.restoreAllMocks();
    } finally {
      drones.dispose();
    }
  });
});
