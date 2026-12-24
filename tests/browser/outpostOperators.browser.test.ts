import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import type { OperatorScene } from '../../src/game/view/level/stations/operatorFigure';
import { createStations, type StationsPart } from '../../src/game/view/level/stations/stationsView';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';
import { buildLevel } from '../../src/sim/level';
import type { Sim } from '../../src/sim/sim';
import { IsPlayer, Position, PrevPosition } from '../../src/sim/traits';

const DT = 1 / 60;
const FAR = { x: 500, z: 500 };
let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
const material = new THREE.MeshStandardNodeMaterial();

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.2, 140);
});
afterAll(() => {
  material.dispose();
  renderer.dispose();
});

const see = (x: number, z: number) => {
  camera.position.set(x + 3, 5, z + 6);
  camera.lookAt(x, 1, z);
  camera.updateMatrixWorld(true);
};
const sceneWith = (over: Partial<OperatorScene> = {}): OperatorScene => ({
  dt: DT,
  player: FAR,
  camera,
  reducedMotion: false,
  ...over,
});
const bonesOf = (root: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Bone) out.push(o);
  });
  return out;
};
/** The largest turn of each joint, by name, over `frames` frames. */
function turns(root: THREE.Object3D, frames: number, step: (i: number) => void): Map<string, number> {
  const bones = bonesOf(root);
  const first = bones.map((b) => b.quaternion.clone());
  const most = new Map(bones.map((b) => [b.name.toLowerCase(), 0]));
  for (let i = 0; i < frames; i++) {
    step(i);
    bones.forEach((b, k) => {
      const name = b.name.toLowerCase();
      const from = first[k] as THREE.Quaternion;
      // Joints read from a file are a little off unit length, which angleTo() takes for a turn.
      const turn = b.quaternion.equals(from) ? 0 : b.quaternion.angleTo(from);
      most.set(name, Math.max(most.get(name) ?? 0, turn));
    });
  }
  return most;
}

async function outpostOne(run: (part: StationsPart, operators: THREE.Object3D[]) => Promise<void> | void) {
  const part = createStations(buildLevel('hub', 7, 0), material);
  await part.ready;
  if (!part.mesh) throw Error('no stations');
  scene.add(part.mesh);
  scene.updateMatrixWorld(true);
  const operators: THREE.Object3D[] = [];
  part.mesh.traverse((o) => {
    if (o.name.startsWith('operator-op_')) operators.push(o);
  });
  try {
    expect(operators).toHaveLength(3);
    await run(part, operators);
  } finally {
    part.dispose();
    part.mesh.removeFromParent();
  }
}
const placeOf = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

test('Joints move: each operator of Outpost I works with body, head and both arms', async () => {
  await outpostOne((part, operators) => {
    for (const operator of operators) {
      const { x, z } = placeOf(operator);
      see(x, z);
      const most = turns(operator, 1200, (i) => part.update(i * DT, sceneWith()));
      for (const joint of ['spine', 'head', 'arm_r', 'forearm_l', 'forearm_r'])
        expect(most.get(joint), `${operator.name} ${joint}`).toBeGreaterThan(0.05);
    }
  });
});

test('Held things stay whole: no edge of a figure stretches while it works', async () => {
  await outpostOne((part, operators) => {
    for (const operator of operators) {
      const { x, z } = placeOf(operator);
      see(x, z);
      const mesh = operator.children.find((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
      const at = mesh.geometry.getAttribute('position');
      const joint = mesh.geometry.getAttribute('skinIndex');
      const lower = mesh.skeleton.bones.flatMap((b, i) => (b.name.startsWith('ForeArm') ? [i] : []));
      const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < 600; i++) part.update(i * DT, sceneWith());
      scene.updateMatrixWorld(true);
      let edges = 0;
      for (let i = 0; i + 1 < at.count; i += 3) {
        if (!lower.includes(joint.getX(i))) continue;
        const built = a.fromBufferAttribute(at, i).distanceTo(b.fromBufferAttribute(at, i + 1));
        const now = mesh.getVertexPosition(i, a).distanceTo(mesh.getVertexPosition(i + 1, b));
        expect(Math.abs(now - built)).toBeLessThan(0.002);
        edges++;
      }
      expect(edges).toBeGreaterThan(50);
    }
  });
});

test('Reduced motion: the joints stand still and only the head turns to the player', async () => {
  await outpostOne((part, operators) => {
    for (const operator of operators) {
      const { x, z } = placeOf(operator);
      see(x, z);
      const yaw = operator.rotation.y;
      part.update(0, sceneWith({ reducedMotion: true }));
      const alone = turns(operator, 600, (i) => part.update(i * DT, sceneWith({ reducedMotion: true })));
      expect(Math.max(...alone.values())).toBeLessThan(1e-6);
      const player = { x: x + 2, z: z + 2 };
      const near = turns(operator, 120, (i) =>
        part.update(i * DT, sceneWith({ reducedMotion: true, player })),
      );
      for (const [joint, turn] of near)
        if (joint === 'head') expect(turn).toBeGreaterThan(0.1);
        else expect(turn, joint).toBeLessThan(1e-6);
      expect(operator.rotation.y).toBeCloseTo(yaw, 9);
    }
  });
});

test('Player comes near: work stops, the operator faces the player, and goes on afterwards', async () => {
  await outpostOne((part, operators) => {
    for (const operator of operators) {
      const { x, z } = placeOf(operator);
      see(x, z);
      const player = { x: x - 1.5, z: z + 1.8 };
      for (let i = 0; i < 180; i++) part.update(i * DT, sceneWith({ player }));
      scene.updateMatrixWorld(true);
      const ahead = operator.getWorldDirection(new THREE.Vector3());
      expect(ahead.dot(new THREE.Vector3(player.x - x, 0, player.z - z).normalize())).toBeGreaterThan(0.98);
      const calm = turns(operator, 600, (i) => part.update(3 + i * DT, sceneWith({ player })));
      expect(calm.get('forearm_r')).toBeLessThan(0.1);
      let biggest = 0;
      const last = new THREE.Quaternion();
      const arm = operator.getObjectByName('ForeArm_R') as THREE.Object3D;
      last.copy(arm.quaternion);
      const again = turns(operator, 1200, (i) => {
        part.update(13 + i * DT, sceneWith());
        biggest = Math.max(biggest, last.angleTo(arm.quaternion));
        last.copy(arm.quaternion);
      });
      expect(again.get('forearm_r')).toBeGreaterThan(0.05);
      // Soft change: the forearm never jumps from one frame to the next.
      expect(biggest).toBeLessThan(0.12);
    }
  });
});

test('Out of view: nothing moves until the operator is seen again', async () => {
  await outpostOne((part, operators) => {
    const operator = operators[0] as THREE.Object3D;
    const { x, z } = placeOf(operator);
    see(x, z);
    part.update(1, sceneWith());
    camera.lookAt(x + 40, 1, z + 80);
    camera.updateMatrixWorld(true);
    const hidden = turns(operator, 300, (i) => part.update(1 + i * DT, sceneWith()));
    expect(Math.max(...hidden.values())).toBe(0);
    see(x, z);
    const seen = turns(operator, 300, (i) => part.update(6 + i * DT, sceneWith()));
    expect(Math.max(...seen.values())).toBeGreaterThan(0.02);
  });
});

test('Draw calls: an operator is at most two drawings, half of what it was', async () => {
  await outpostOne((_part, operators) => {
    for (const operator of operators) {
      const meshes: THREE.Object3D[] = [];
      operator.traverse((o) => {
        if (o instanceof THREE.Mesh) meshes.push(o);
      });
      expect(meshes.length).toBeLessThanOrEqual(2);
    }
  });
});

/** Runs the figures of one outpost and gives the bones of the person at the shop. */
async function shopOf(
  depth: number,
  reducedMotion: boolean,
  run: (step: () => void, person: THREE.Object3D, sim: Sim) => void,
) {
  const sim = createSim({ seed: 7, scene: 'hub', depth });
  const shop = sim.level.stations.find((s) => s.kind === 'merchant');
  if (!shop) throw Error('no shop');
  const ctx = {
    renderer,
    scene,
    camera,
    quality: QUALITY.high,
    testMode: true,
    reducedMotion,
  } as ViewContext;
  const view = createActorsView(ctx, sim);
  await view.ready;
  const hero = sim.world.queryFirst(IsPlayer, Position);
  const a = (shop.rot * Math.PI) / 2;
  const at = { x: shop.x + Math.sin(a) * 9, z: shop.z + Math.cos(a) * 9 };
  hero?.set(Position, at);
  hero?.set(PrevPosition, at);
  see(shop.x, shop.z);
  let tick = 0;
  const step = () => {
    tick++;
    const frame: FrameInfo = {
      tick,
      alpha: 1,
      time: tick * DT,
      dt: DT,
      focus: { x: shop.x, z: shop.z },
      azimuth: 0,
    };
    view.update(sim, [], frame);
  };
  try {
    step();
    step();
    const person = view.staff().find((s) => s.station === 'merchant')?.root;
    if (!person) throw Error('nobody at the shop');
    run(step, person, sim);
  } finally {
    view.dispose();
    destroySim(sim);
  }
}

test.each([1, 2, 3, 4])(
  'Staff works: at the shop of outpost %i (counted from 0) arms move',
  async (depth) => {
    await shopOf(depth, false, (step, person) => {
      const most = turns(person, 1100, step);
      expect(most.get('head')).toBeGreaterThan(0.02);
      expect(most.get('lowerarm.r') ?? most.get('lowerarmr')).toBeGreaterThan(0.2);
    });
  },
);

test('Staff with reduced motion: still pose, only the head follows the player', async () => {
  await shopOf(1, true, (step, person, sim) => {
    const alone = turns(person, 300, step);
    expect(Math.max(...alone.values())).toBeLessThan(1e-6);
    const yaw = person.rotation.y;
    const hero = sim.world.queryFirst(IsPlayer, Position);
    const at = { x: person.position.x - 1.5, z: person.position.z + 2 };
    hero?.set(Position, at);
    hero?.set(PrevPosition, at);
    const near = turns(person, 120, step);
    for (const [joint, turn] of near)
      if (joint === 'head') expect(turn).toBeGreaterThan(0.1);
      else expect(turn, joint).toBeLessThan(1e-6);
    expect(person.rotation.y).toBe(yaw);
  });
});
